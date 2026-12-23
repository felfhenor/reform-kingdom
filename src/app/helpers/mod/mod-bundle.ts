import { contentTypeList } from '@helpers/content/content-initializers';
import { t } from '@helpers/i18n/i18n';
import {
  modLocaleTranslationsParse,
  modTranslationsParse,
} from '@helpers/mod/mod-bundle-i18n';
import { modFileText, modParseData } from '@helpers/mod/mod-file-data';
import {
  MOD_BACKGROUND_SHEET,
  MOD_SPRITE_SIZE,
} from '@helpers/mod/mod-sprites';
import { tiledTilesetInline } from '@helpers/pixi/tiled-map-inline';
import type {
  I18nLazyText,
  IsContentItem,
  ModBundle,
  ModBundleParseIO,
  ModBundleParseResult,
  ModFile,
  ModManifest,
  ModMapPatch,
  ModSprite,
  TiledMap,
  TiledObject,
  TiledTileset,
  TiledTilesetInlineIO,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

const MOD_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const TILESET_NAME_PATTERN = /([^/]+)\.tsj$/;
const BASE_IMAGE_PATTERN = /(?:^|\/)mapdata\/([^/]+\.png)$/;
// Zips often wrap everything in one top-level folder; strip it so paths start at the mod root.
export function modFilesNormalize(files: ModFile[]): ModFile[] {
  const cleaned = files.map((file) => ({
    ...file,
    path: file.path.replace(/\\/g, '/').replace(/^\/+/, ''),
  }));
  const manifest = sortBy(
    cleaned.filter((file) => /(^|\/)mod\.ya?ml$/.test(file.path)),
    (file) => file.path.length,
  )[0];
  const prefix = manifest ? manifest.path.replace(/mod\.ya?ml$/, '') : '';
  return cleaned
    .filter((file) => file.path.startsWith(prefix))
    .map((file) => ({ ...file, path: file.path.slice(prefix.length) }));
}

export function modManifestParse(
  raw: unknown,
  errors: I18nLazyText[],
): ModManifest | undefined {
  const data = (raw ?? {}) as Record<string, unknown>;
  const id = String(data['id'] ?? '');
  if (!MOD_ID_PATTERN.test(id)) {
    errors.push(() => t('modValidation.manifestId'));
    return undefined;
  }

  if (!data['name'] || data['version'] === undefined) {
    errors.push(() => t('modValidation.manifestNameVersion'));
    return undefined;
  }

  const kind = data['kind'] === 'i18n' ? 'i18n' : 'content';
  return {
    id,
    name: String(data['name']),
    version: String(data['version']),
    kind,
    author: data['author'] ? String(data['author']) : undefined,
    description: data['description'] ? String(data['description']) : undefined,
    gameVersion: data['gameVersion']
      ? String(data['gameVersion']).replace(/^v/, '')
      : undefined,
  };
}

function modContentParse(
  files: ModFile[],
  contentTypes: string[],
  io: ModBundleParseIO,
  errors: I18nLazyText[],
): Record<string, IsContentItem[]> {
  const content: Record<string, IsContentItem[]> = {};
  files.forEach((file) => {
    const match = /^content\/([^/]+)\/.+\.(ya?ml|json)$/.exec(file.path);
    if (!match) return;

    const type = match[1];
    if (!contentTypes.includes(type)) {
      errors.push(() =>
        t('modValidation.notContentType', { file: file.path, type }),
      );
      return;
    }

    const entries = modParseData(file, io);
    if (!Array.isArray(entries)) {
      errors.push(() =>
        t('modValidation.expectedEntries', { file: file.path }),
      );
      return;
    }

    entries.forEach((entry, index) => {
      if (entry && typeof entry === 'object') {
        (content[type] ??= []).push(entry as IsContentItem);
      } else {
        errors.push(() =>
          t('modValidation.entryWithoutFields', {
            file: file.path,
            entry: index + 1,
          }),
        );
      }
    });
  });
  return content;
}

// PNG width lives at a fixed offset in the IHDR chunk.
export function modPngWidth(file: ModFile): number {
  const bytes = file.data;
  if (bytes.length < 24) return 0;
  return (
    ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0
  );
}

function modSpritesParse(
  files: ModFile[],
  io: ModBundleParseIO,
  errors: I18nLazyText[],
): ModSprite[] {
  return files.flatMap((file) => {
    const match = /^sprites\/([^/]+)\/([^/]+)\.png$/.exec(file.path);
    if (!match) return [];

    const width = modPngWidth(file);
    const isGrid = match[1] !== MOD_BACKGROUND_SHEET;
    if (width === 0 || (isGrid && width % MOD_SPRITE_SIZE !== 0)) {
      errors.push(() =>
        t('modValidation.spriteWidth', {
          file: file.path,
          size: MOD_SPRITE_SIZE,
        }),
      );
      return [];
    }

    return [
      {
        sheet: match[1],
        sprite: match[2],
        url: io.toUrl(file),
        width,
      },
    ];
  });
}

function modTsjReader(
  byPath: Map<string, ModFile>,
  io: ModBundleParseIO,
  onMissing: (path: string) => void,
): TiledTilesetInlineIO['readTsj'] {
  return (path) => {
    // A base tileset name always means the game's own, wherever the mod's copy sits.
    const baseName = TILESET_NAME_PATTERN.exec(path)?.[1];
    const base = baseName ? io.baseTileset(baseName) : undefined;
    if (base) {
      return {
        data: base as unknown as Record<string, unknown>,
        inlined: true,
      };
    }

    const file = byPath.get(path);
    if (file) return { data: JSON.parse(modFileText(file)) };

    onMissing(path);
    return undefined;
  };
}

function modImagePather(
  byPath: Map<string, ModFile>,
  io: ModBundleParseIO,
  onMissing: (path: string) => void,
): TiledTilesetInlineIO['imagePath'] {
  return (path) => {
    const file = byPath.get(path);
    if (file) return io.toUrl(file);

    const baseImage = BASE_IMAGE_PATTERN.exec(path)?.[1];
    if (baseImage) return `../mapdata/${baseImage}`;

    onMissing(path);
    return '';
  };
}

function modMapTilesetIO(
  files: ModFile[],
  io: ModBundleParseIO,
  errors: I18nLazyText[],
  mapPath: string,
): TiledTilesetInlineIO {
  const byPath = new Map(files.map((file) => [file.path, file]));
  return {
    readTsj: modTsjReader(byPath, io, (path) =>
      errors.push(() =>
        t('modValidation.tilesetNotFound', { file: mapPath, path }),
      ),
    ),
    imagePath: modImagePather(byPath, io, (path) =>
      errors.push(() =>
        t('modValidation.tilesetImageNotFound', { file: mapPath, path }),
      ),
    ),
  };
}

function modMapParse(
  file: ModFile,
  files: ModFile[],
  io: ModBundleParseIO,
  errors: I18nLazyText[],
): TiledMap | undefined {
  const map = JSON.parse(modFileText(file)) as TiledMap;
  const tilesetIO = modMapTilesetIO(files, io, errors, file.path);
  const tilesets = (map.tilesets ?? []).map((tileset) =>
    tiledTilesetInline(
      tileset as unknown as Record<string, unknown>,
      'maps',
      tilesetIO,
    ),
  );
  if (tilesets.some((tileset) => !tileset)) return undefined;

  return { ...map, tilesets: tilesets as unknown as TiledTileset[] };
}

function modMapsParse(
  files: ModFile[],
  io: ModBundleParseIO,
  errors: I18nLazyText[],
): Record<string, TiledMap> {
  const maps: Record<string, TiledMap> = Object.create(null);
  files.forEach((file) => {
    const name = /^maps\/([^/]+)\.json$/.exec(file.path)?.[1];
    if (!name || name.includes('.patch')) return;

    const map = modMapParse(file, files, io, errors);
    if (map) maps[name] = map;
  });
  return maps;
}

function modMapPatchesParse(
  files: ModFile[],
  io: ModBundleParseIO,
  errors: I18nLazyText[],
): ModMapPatch[] {
  return files.flatMap((file) => {
    const map = /^maps\/([^/]+)\.patch\.(ya?ml|json)$/.exec(file.path)?.[1];
    if (!map) return [];

    const objects = modParseData(file, io);
    if (!Array.isArray(objects)) {
      errors.push(() =>
        t('modValidation.expectedMapObjects', { file: file.path }),
      );
      return [];
    }

    return [{ map, objects: objects as TiledObject[] }];
  });
}

function modBundleBuild(
  manifest: ModManifest,
  files: ModFile[],
  contentTypes: string[],
  io: ModBundleParseIO,
  errors: I18nLazyText[],
  warnings: I18nLazyText[],
): ModBundle {
  return {
    manifest,
    content: modContentParse(files, contentTypes, io, errors),
    maps: modMapsParse(files, io, errors),
    mapPatches: modMapPatchesParse(files, io, errors),
    sprites: modSpritesParse(files, io, errors),
    translations:
      manifest.kind === 'i18n'
        ? modTranslationsParse(files, contentTypes, io, errors)
        : undefined,
    localeTranslations:
      manifest.kind === 'i18n'
        ? undefined
        : modLocaleTranslationsParse(files, contentTypes, io, errors, warnings),
  };
}

export function modBundleParse(
  rawFiles: ModFile[],
  io: ModBundleParseIO,
): ModBundleParseResult {
  const contentTypes: string[] = contentTypeList();
  const errors: I18nLazyText[] = [];
  const warnings: I18nLazyText[] = [];
  const files = modFilesNormalize(rawFiles);
  const manifestFile = files.find((file) => /^mod\.ya?ml$/.test(file.path));
  if (!manifestFile)
    return { errors: [() => t('modValidation.missingManifest')] };

  try {
    const manifest = modManifestParse(modParseData(manifestFile, io), errors);
    if (!manifest) return { errors };

    const bundle = modBundleBuild(
      manifest,
      files,
      contentTypes,
      io,
      errors,
      warnings,
    );
    return { bundle, errors, warnings };
  } catch (err) {
    errors.push(() =>
      t('modValidation.couldNotReadMod', { error: (err as Error).message }),
    );
    return { errors };
  }
}
