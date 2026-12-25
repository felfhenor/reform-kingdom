import '@/testing/reset';

import { modBundleParse, modPngWidth } from '@helpers/mod/mod-bundle';
import type { ModFile, TiledTileset } from '@interfaces';
import * as yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';

const encoder = new TextEncoder();
function text(path: string, body: string): ModFile {
  return {
    path,
    data: encoder.encode(body),
  };
}

function png(path: string, width: number): ModFile {
  const data = new Uint8Array(24);
  new DataView(data.buffer).setUint32(16, width);
  return { path, data };
}

const terrain = { name: 'terrain', image: '../mapdata/terrain.png' };
const io = {
  toUrl: (file: ModFile) => `blob:${file.path}`,
  parseYaml: (body: string) => yaml.load(body),
  baseTileset: (name: string) =>
    name === 'terrain' ? (terrain as unknown as TiledTileset) : undefined,
};

const MANIFEST = text('wrap/mod.yml', 'id: my-mod\nname: My Mod\nversion: 1.2');

describe('modBundleParse', () => {
  it('reads manifest, content, sprites, maps and patches under a wrapper folder', () => {
    const { bundle, errors } = modBundleParse(
      [
        MANIFEST,
        text('wrap/content/item/gems.yml', '- id: gem\n  name: Gem'),
        png('wrap/sprites/item/gem.png', 128),
        text(
          'wrap/maps/Cave.json',
          JSON.stringify({
            layers: [],
            tilesets: [
              { firstgid: 1, source: '../public/mapdata/terrain.tsj' },
            ],
          }),
        ),
        text(
          'wrap/maps/Carrina.patch.yml',
          '- name: Portal\n  type: TeleportNode',
        ),
      ],
      io,
    );

    expect(errors).toEqual([]);
    expect(bundle?.manifest).toMatchObject({
      id: 'my-mod',
      version: '1.2',
      kind: 'content',
    });
    expect(bundle?.content['item'][0].name).toBe('Gem');
    expect(bundle?.sprites).toEqual([
      {
        sheet: 'item',
        sprite: 'gem',
        url: 'blob:sprites/item/gem.png',
        width: 128,
      },
    ]);
    expect(bundle?.maps['Cave'].tilesets[0]).toEqual({
      ...terrain,
      firstgid: 1,
    });
    expect(bundle?.mapPatches[0].map).toBe('Carrina');
  });

  it('uses the base tileset for a base name in any folder, even when the mod ships a copy', () => {
    const map = JSON.stringify({
      layers: [],
      tilesets: [
        { firstgid: 1, source: 'tiles/terrain.tsj' },
        { firstgid: 500, source: 'tiles/cave.tsj' },
      ],
    });
    const { bundle, errors } = modBundleParse(
      [
        MANIFEST,
        text('wrap/maps/Cave.json', map),
        text('wrap/maps/tiles/terrain.tsj', '{"name":"copy","image":"x.png"}'),
        text('wrap/maps/tiles/cave.tsj', '{"name":"cave","image":"cave.png"}'),
        png('wrap/maps/tiles/cave.png', 64),
      ],
      io,
    );

    expect(errors).toEqual([]);
    expect(bundle?.maps['Cave'].tilesets).toEqual([
      { ...terrain, firstgid: 1 },
      { name: 'cave', image: 'blob:maps/tiles/cave.png', firstgid: 500 },
    ]);
  });

  it('rejects a missing or bad manifest', () => {
    expect(modBundleParse([], io).errors.map((error) => error())).toEqual([
      'Missing mod.yml.',
    ]);
    expect(
      modBundleParse([text('mod.yml', 'id: Bad Id')], io).bundle,
    ).toBeUndefined();
  });

  it('reports unknown content types, bad sprites and missing tilesets', () => {
    const { errors } = modBundleParse(
      [
        MANIFEST,
        text('wrap/content/nope/x.yml', '- id: a'),
        png('wrap/sprites/item/odd.png', 50),
        text(
          'wrap/maps/M.json',
          JSON.stringify({
            layers: [],
            tilesets: [{ firstgid: 1, source: 'gone.tsj' }],
          }),
        ),
      ],
      io,
    );

    expect(errors).toHaveLength(3);
  });

  it('reports list items without fields', () => {
    const { errors } = modBundleParse(
      [MANIFEST, text('wrap/content/item/x.yml', '- id: a\n  name: A\n-')],
      io,
    );

    expect(errors.map((error) => error())).toEqual([
      'content/item/x.yml: entry 2 has no fields.',
    ]);
  });

  it('takes node backgrounds at any width', () => {
    const { bundle, errors } = modBundleParse(
      [MANIFEST, png('wrap/sprites/backgrounds/cave.png', 1000)],
      io,
    );

    expect(errors).toEqual([]);
    expect(bundle?.sprites[0]).toMatchObject({
      sheet: 'backgrounds',
      sprite: 'cave',
    });
  });

  it('survives unparseable files', () => {
    const { errors } = modBundleParse(
      [MANIFEST, text('wrap/maps/M.json', '{not json')],
      io,
    );
    expect(errors[0]()).toContain('Could not read mod');
  });
});

describe('modBundleParse translations', () => {
  const I18N_MANIFEST = text(
    'mod.yml',
    'id: fr\nname: French\nversion: 1\nkind: i18n',
  );

  it('reads an i18n mod with the game language layout', () => {
    const { bundle, errors } = modBundleParse(
      [
        I18N_MANIFEST,
        text('i18n/language.yml', 'locale: fr\nlanguageName: Français'),
        text('i18n/ui.yml', 'mods:\n  useLanguage: Utiliser'),
      ],
      io,
    );

    expect(errors).toEqual([]);
    expect(bundle?.manifest.kind).toBe('i18n');
    expect(bundle?.translations).toMatchObject({
      locale: 'fr',
      languageName: 'Français',
      ui: { 'mods.useLanguage': 'Utiliser' },
    });
  });

  it('treats an empty translation file as nothing translated', () => {
    const { errors } = modBundleParse(
      [
        I18N_MANIFEST,
        text('i18n/language.yml', 'locale: fr\nlanguageName: Français'),
        text('i18n/content/item.yml', ''),
      ],
      io,
    );

    expect(errors).toEqual([]);
  });

  it('requires language.yml', () => {
    const { errors } = modBundleParse([I18N_MANIFEST], io);

    expect(errors.map((error) => error())).toEqual([
      'i18n: Missing language.yml.',
    ]);
  });

  it('ignores an i18n folder in a content mod', () => {
    const { bundle } = modBundleParse(
      [MANIFEST, text('wrap/i18n/language.yml', 'locale: fr')],
      io,
    );

    expect(bundle?.translations).toBeUndefined();
  });
});

describe('content mod translations', () => {
  const CONTENT = text('mod.yml', 'id: grotto\nname: Grotto\nversion: 1');

  it('reads each i18n/<locale>/ folder without a language.yml', () => {
    const { bundle, errors, warnings } = modBundleParse(
      [
        CONTENT,
        text('i18n/fr/content/item.yml', 'Gem:\n  name: Gemme'),
        text('i18n/pt-BR/nodes.yml', 'Grotto Mouth: Boca da Gruta'),
      ],
      io,
    );

    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(bundle?.translations).toBeUndefined();
    expect(bundle?.localeTranslations?.['fr']?.content).toEqual({
      item: { Gem: { name: 'Gemme' } },
    });
    expect(bundle?.localeTranslations?.['pt-BR']?.nodes).toEqual({
      'Grotto Mouth': 'Boca da Gruta',
    });
  });

  it('skips what the game would misread, with a warning rather than dropping the mod', () => {
    const { bundle, errors, warnings } = modBundleParse(
      [
        CONTENT,
        text('i18n/language.yml', 'locale: fr\nlanguageName: Français'),
        text('i18n/content/item.yml', 'Gem:\n  name: Gemme'),
        text('i18n/pt-br/nodes.yml', 'A: B'),
        text('i18n/en/nodes.yml', 'A: B'),
        text('i18n/fr/ui.yml', 'menu:\n  play: Jouer'),
        text('i18n/.removeme', ''),
      ],
      io,
    );

    expect(errors).toEqual([]);
    expect(bundle?.localeTranslations).toEqual({});
    expect(warnings?.map((warning) => warning())).toEqual([
      expect.stringContaining('i18n/language.yml: skipped'),
      'i18n/content/: skipped. "content" isn\'t a locale folder (like fr or pt-BR).',
      'i18n/pt-br/: skipped. "pt-br" isn\'t a locale folder (like fr or pt-BR).',
      'i18n/en/: skipped. English comes from the entries.',
      expect.stringContaining("i18n/fr/ui.yml: skipped. A content mod can't"),
    ]);
  });

  it('reports bad lines inside a locale as that locale’s errors', () => {
    const { errors } = modBundleParse(
      [CONTENT, text('i18n/fr/content/nothing.yml', 'X:\n  name: Y')],
      io,
    );

    expect(errors.map((error) => error())).toEqual([
      expect.stringMatching(/^i18n\/fr: /),
    ]);
  });
});

describe('modPngWidth', () => {
  it('reads the IHDR width', () => {
    expect(modPngWidth(png('a.png', 64))).toBe(64);
    expect(modPngWidth({ path: 'a.png', data: new Uint8Array(4) })).toBe(0);
  });
});
