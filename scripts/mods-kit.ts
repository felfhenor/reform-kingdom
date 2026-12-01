import { contentTypeList } from '@helpers/content/content-initializers';
import type { ModFile } from '@interfaces';
import { sortBy } from 'es-toolkit/compat';
import fs from 'fs-extra';
import * as yaml from 'js-yaml';
import path from 'path';
import { i18nTemplateFiles } from './i18n-template';
import { modDirFiles, zipModFiles } from './mods-files';
import rec from 'recursive-readdir';

// Builds dist/mods/reform-modkit(.zip): the only thing modders get, so it's generated from the game data and never edited by hand.
const KIT = 'reform-modkit';
const OUT_DIR = path.resolve('dist/mods');
const JSON_DIR = path.resolve('public/json');
const MAPDATA_DIR = path.resolve('public/mapdata');
const ART_DIR = path.resolve('gameassets');
const BACKGROUND_DIR = path.resolve('public/asset/nodebg');
const SAMPLE_BACKGROUND = 'cave-crystal-red.png';
const MOD = 'my-mod';
const TRANSLATION_MOD = 'my-translation';
const ENGLISH_UI = path.resolve('gamedata/i18n/en/ui.yml');
const MANIFEST_HEADER = [
  '# id: lowercase letters, numbers and dashes. Savefiles use this to find your mod - do not change it!',
  '# version: bump it for every release. Savefiles use this to update your mod.',
  "# gameVersion: the game version you built against. The mod manager in-game will warn players if there's a mismatch.",
  '',
].join('\n');

const files: ModFile[] = [];
const text = (filePath: string, body: string) =>
  files.push({ path: filePath, data: new Uint8Array(Buffer.from(body)) });
const copy = (filePath: string, source: string) =>
  files.push({ path: filePath, data: new Uint8Array(fs.readFileSync(source)) });
const dump = (data: unknown) => yaml.dump(data, { lineWidth: -1 });

const gameVersion = (): string =>
  String(fs.readJsonSync(path.resolve('package.json')).version);

const artSheets = (): string[] =>
  fs
    .readdirSync(ART_DIR)
    .filter((sheet) => fs.statSync(path.join(ART_DIR, sheet)).isDirectory());

const addModSkeleton = () => {
  text(
    `${MOD}/mod.yml`,
    MANIFEST_HEADER +
      yaml.dump(
        {
          id: MOD,
          name: 'My Mod',
          version: '1.0.0',
          author: 'Your Name',
          description: 'What your mod adds or changes.',
          gameVersion: gameVersion(),
        },
        { lineWidth: -1, forceQuotes: true },
      ),
  );
  contentTypeList().forEach((type) =>
    text(`${MOD}/content/${type}/.removeme`, ''),
  );
  [...artSheets(), 'backgrounds'].forEach((sheet) =>
    text(`${MOD}/sprites/${sheet}/.removeme`, ''),
  );
};

// Tiled needs the tilesets on disk to open a map; the game swaps in its own by file name.
const kitMapJson = (map: { tilesets: { source?: string }[] }, indent = 1) =>
  JSON.stringify(
    {
      ...map,
      tilesets: map.tilesets.map((tileset) =>
        tileset.source
          ? { ...tileset, source: `tilesets/${path.basename(tileset.source)}` }
          : tileset,
      ),
    },
    null,
    indent,
  );

const addTilesets = (modDir: string) =>
  fs
    .readdirSync(MAPDATA_DIR)
    .forEach((file) =>
      copy(`${modDir}/maps/tilesets/${file}`, path.join(MAPDATA_DIR, file)),
    );

const addTemplateMap = () => {
  text(
    `${MOD}/maps/MyMap.json`,
    kitMapJson(fs.readJsonSync(path.resolve('gamemaps/Template.json'))),
  );
  addTilesets(MOD);
};

const addExample = async () => {
  const dir = 'examples/showcase';
  (await modDirFiles('showcase')).forEach((file) => {
    if (!/^maps\/[^/]+\.json$/.test(file.path)) {
      files.push({ ...file, path: `${dir}/${file.path}` });
      return;
    }
    const map = JSON.parse(Buffer.from(file.data).toString('utf-8'));
    text(`${dir}/${file.path}`, kitMapJson(map));
  });
  addTilesets(dir);
};

const addContentIndex = (all: Record<string, { id: string; name: string }[]>) =>
  Object.entries(all).forEach(([type, entries]) => {
    const rows = sortBy(
      entries.map((entry) => ({ name: entry.name, id: entry.id })),
      (entry) => entry.name.toLowerCase(),
    );
    text(`reference/content/${type}.yml`, dump(rows));
  });

type KitMapLayer = { name: string; objects?: { name: string; type: string }[] };
type KitMap = { width: number; height: number; layers: KitMapLayer[] };

const addMapIndex = (maps: Record<string, KitMap>) => {
  const rows = Object.entries(maps)
    .filter(([name]) => name !== 'Template')
    .map(([name, map]) => ({
      map: name,
      tiles: `${map.width}x${map.height}`,
      nodes: (
        map.layers.find((layer) => layer.name === 'Explore Nodes')?.objects ??
        []
      ).map((node) => `${node.name} (${node.type})`),
    }));
  text('reference/maps.yml', dump(rows));
};

type KitArtEntry = { sprite?: string; frames?: number };

// Base animations are stored one frame per file, so the list marks where each animation starts.
const animationFrames = (
  all: Record<string, KitArtEntry[]>,
  sheet: string,
): Map<string, number> =>
  new Map(
    (all[sheet] ?? [])
      .filter((entry) => !!entry.sprite && (entry.frames ?? 1) > 1)
      .map((entry) => [entry.sprite as string, entry.frames as number]),
  );

const addArtIndex = (all: Record<string, KitArtEntry[]>) => {
  artSheets().forEach((sheet) => {
    const sprites = sortBy(fs.readdirSync(path.join(ART_DIR, sheet)));
    const frames = animationFrames(all, sheet);
    text(
      `reference/sprites/${sheet}.txt`,
      sprites
        .map((file) => path.basename(file, '.png'))
        .map((name) =>
          frames.has(name) ? `${name} (${frames.get(name)} frames)` : name,
        )
        .join('\n'),
    );
    copy(
      `reference/art/${sheet}/${sprites[0]}`,
      path.join(ART_DIR, sheet, sprites[0]),
    );
  });
  const backgrounds = sortBy(fs.readdirSync(BACKGROUND_DIR));
  text(
    'reference/backgrounds.txt',
    backgrounds.map((file) => path.basename(file, '.png')).join('\n'),
  );
  copy(
    `reference/art/backgrounds/${SAMPLE_BACKGROUND}`,
    path.join(BACKGROUND_DIR, SAMPLE_BACKGROUND),
  );
};

// Same layout as gamedata/i18n/<locale>, so a translation can move between a mod and the base game unchanged.
const addTranslationSkeleton = (
  all: Record<string, unknown[]>,
  maps: Record<string, unknown>,
) => {
  text(
    `${TRANSLATION_MOD}/mod.yml`,
    MANIFEST_HEADER +
      yaml.dump(
        {
          id: TRANSLATION_MOD,
          name: 'My Translation',
          version: '1.0.0',
          kind: 'i18n',
          author: 'Your Name',
          description: 'Translates the game into your language.',
          gameVersion: gameVersion(),
        },
        { lineWidth: -1, forceQuotes: true },
      ),
  );
  text(
    `${TRANSLATION_MOD}/i18n/language.yml`,
    [
      '# locale: a language tag such as fr, de, or pt-BR.',
      '# languageName: the language name in that language.',
      dump({ locale: 'fr', languageName: 'Français' }),
    ].join('\n'),
  );
  const englishUi = yaml.load(fs.readFileSync(ENGLISH_UI, 'utf-8'));
  Object.entries(i18nTemplateFiles(englishUi, all, maps)).forEach(
    ([file, body]) => text(`${TRANSLATION_MOD}/i18n/${file}`, body),
  );
};

// The content editor's read-only base for editing a mod in the browser: rfk's editor descriptor, rewritten to the
// kit's own paths, with the schemas, the game's content as authored (names, not ids) and its art.
const EDITOR = 'editor';

type KitArtSheet = {
  atlas?: string;
  image: string;
  frame: string;
  folder: string;
  file: string;
};

const readAuthored = async (): Promise<Record<string, unknown[]>> => {
  const out: Record<string, unknown[]> = {};
  const files = sortBy(await rec(path.resolve('gamedata')));
  files
    .map((file) =>
      path.relative(path.resolve('gamedata'), file).replace(/\\/g, '/'),
    )
    .filter((file) => /\.ya?ml$/.test(file) && !file.startsWith('i18n/'))
    .forEach((file) => {
      const doc = yaml.load(
        fs.readFileSync(path.resolve('gamedata', file), 'utf-8'),
      );
      if (Array.isArray(doc)) (out[file.split('/')[0]] ??= []).push(...doc);
    });
  return out;
};

const addEditorBase = async () => {
  const game = fs.readJsonSync(path.resolve('fel-editor.json'));
  const sheets: Record<string, Record<string, string>> = {};
  Object.entries(
    (game.art?.sheets ?? {}) as Record<string, KitArtSheet>,
  ).forEach(([name, sheet]: [string, KitArtSheet]) => {
    if (sheet.atlas) {
      copy(`${EDITOR}/art/${name}.json`, path.resolve(sheet.atlas));
      copy(
        `${EDITOR}/art/${name}${path.extname(sheet.image)}`,
        path.resolve(sheet.image),
      );
      sheets[name] = {
        atlas: `art/${name}.json`,
        image: `art/${name}${path.extname(sheet.image)}`,
        frame: sheet.frame,
      };
      return;
    }
    fs.readdirSync(path.resolve(sheet.folder)).forEach((file) =>
      copy(`${EDITOR}/art/${name}/${file}`, path.resolve(sheet.folder, file)),
    );
    sheets[name] = { folder: `art/${name}`, file: sheet.file };
  });
  game.types.forEach((type: { schema: string }) =>
    copy(`${EDITOR}/${type.schema}`, path.resolve(type.schema)),
  );
  copy(`${EDITOR}/i18n/template.json`, path.resolve(game.i18n.template));
  text(`${EDITOR}/base/content.json`, JSON.stringify(await readAuthored()));
  // Compact, since the hosted editor downloads them; Tiled opens them all the same.
  fs.readdirSync(path.resolve(game.maps.root))
    .filter((file) => file.endsWith('.json'))
    .forEach((file) =>
      text(
        `${EDITOR}/maps/${file}`,
        kitMapJson(fs.readJsonSync(path.resolve(game.maps.root, file)), 0),
      ),
    );
  addTilesets(EDITOR);
  // A kit's mods are the folder being edited, so there's no mods folder to point at.
  const mods = { ...game.mods };
  delete mods.root;
  const descriptor = {
    ...game,
    kind: 'modkit',
    version: gameVersion(),
    content: { root: mods.content, partial: game.content.partial },
    i18n: { ...game.i18n, root: mods.i18n, template: 'i18n/template.json' },
    art: { ...game.art, sheets },
    maps: { ...game.maps, root: 'maps', tilesets: 'maps/tilesets' },
    mods,
    base: { content: 'base/content.json' },
    writable: ['**'],
  };
  delete descriptor.builtContent;
  text(`${EDITOR}/fel-editor.json`, JSON.stringify(descriptor, null, 2));
  const listed = files
    .map((file) => file.path)
    .filter((file) => file.startsWith(`${EDITOR}/`))
    .map((file) => file.slice(EDITOR.length + 1))
    .sort();
  text(`${EDITOR}/index.json`, JSON.stringify(listed, null, 2));
};

const run = async () => {
  copy('MODDING.md', path.resolve('MODDING.md'));
  addModSkeleton();
  addTemplateMap();
  const all = fs.readJsonSync(path.join(JSON_DIR, 'all.json'));
  const maps = fs.readJsonSync(path.join(JSON_DIR, 'all-maps.json'));
  addTranslationSkeleton(all, maps);
  addContentIndex(all);
  addMapIndex(maps);
  addArtIndex(all);
  await addExample();
  await addEditorBase();

  const kitDir = path.join(OUT_DIR, KIT);
  fs.removeSync(kitDir);
  files.forEach((file) =>
    fs.outputFileSync(path.join(kitDir, file.path), file.data),
  );
  fs.writeFileSync(
    `${kitDir}.zip`,
    await zipModFiles(
      files.map((file) => ({ ...file, path: `${KIT}/${file.path}` })),
    ),
  );
  console.log(`Wrote ${files.length} files to dist/mods/${KIT} and ${KIT}.zip`);
};

run();
