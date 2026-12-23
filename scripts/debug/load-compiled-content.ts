/**
 * Loads the compiled `public/json/*.json` output (produced by
 * `npm run gamedata:build` / `npm run build:maps`) from disk and populates
 * the same `@helpers/content` / `@helpers/maps` signals that `ContentService`
 * populates in the browser - so the analysis functions under
 * `src/app/helpers/debug/` behave identically whether they're called from a
 * CLI script or the `/debug` dashboard.
 */

import { unfurlContent } from '@helpers/content/content';
import { i18nLayersApply } from '@helpers/i18n/i18n';
import { setAllMaps, setBaseTilesets } from '@helpers/maps';
import type {
  GameMap,
  I18nLanguageData,
  IsContentItem,
  TiledTileset,
} from '@interfaces';
import fs from 'fs-extra';
import path from 'path';

import { CONTENT_OUT_DIR } from '../content-out-dir';

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const JSON_DIR = path.join(ROOT_DIR, CONTENT_OUT_DIR);

function requireJson(filePath: string, description: string): unknown {
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `Could not find ${description} at "${filePath}". Run "npm run gamedata:build" (or "npm run build") before running this script.`,
    );
  }

  return fs.readJsonSync(filePath);
}

export function loadCompiledContentFromDisk(): void {
  i18nLayersApply([
    requireJson(
      path.join(JSON_DIR, 'i18n/en.json'),
      'the compiled English text (i18n/en.json)',
    ) as I18nLanguageData,
  ]);

  const assets = requireJson(
    path.join(JSON_DIR, 'all.json'),
    'compiled content (all.json)',
  ) as Record<string, IsContentItem[]>;
  unfurlContent(assets, (message) => console.warn(`[Content] ${message}`));

  const allMaps = requireJson(
    path.join(JSON_DIR, 'all-maps.json'),
    'the compiled map bundle (all-maps.json)',
  ) as Record<string, unknown>;

  const maps = new Map<string, GameMap>();
  Object.entries(allMaps).forEach(([name, data]) => {
    maps.set(name, { name, data });
  });
  setAllMaps(maps);

  setBaseTilesets(
    requireJson(
      path.join(JSON_DIR, 'all-tilesets.json'),
      'the compiled tileset bundle (all-tilesets.json)',
    ) as Record<string, TiledTileset>,
  );
}
