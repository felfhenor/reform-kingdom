import {
  contentSnapshotBase,
  getEntriesByType,
} from '@helpers/content/content';
import { i18nTiledObjectNames } from '@helpers/i18n/i18n-fields';
import { i18nValidate } from '@helpers/i18n/i18n-validate';
import { allMaps, baseTilesetGet, mapsSnapshotBase } from '@helpers/maps';
import { modsApply, modsApplyErrors } from '@helpers/mod/mod-apply';
import { modBundleParse } from '@helpers/mod/mod-bundle';
import type {
  ContentType,
  I18nLanguageData,
  IsContentItem,
  TiledMap,
} from '@interfaces';
import fs from 'fs-extra';
import * as yaml from 'js-yaml';

import { loadCompiledContentFromDisk } from './debug/load-compiled-content';
import { modDirFiles, modDirs } from './mods-files';

const io = {
  toUrl: (file: { path: string }) => `blob:${file.path}`,
  parseYaml: (text: string) => yaml.load(text),
  baseTileset: baseTilesetGet,
};

const englishLanguage = (): I18nLanguageData =>
  fs.readJsonSync('public/json/i18n/en.json');

const mapNodeNames = (): string[] =>
  Object.values(
    fs.readJsonSync('public/json/all-maps.json') as Record<string, TiledMap>,
  ).flatMap(i18nTiledObjectNames);

// The maps as applied, so a content mod's own map nodes count as known names.
const liveNodeNames = (): string[] =>
  [...allMaps().values()].flatMap((map) =>
    i18nTiledObjectNames(map.data as TiledMap),
  );

// Unknown lines only warn, since a translation can outlive content a game update removed.
const validateTranslations = (
  translations: I18nLanguageData,
  nodeNames = mapNodeNames(),
): string[] => {
  const { errors, warnings } = i18nValidate(
    translations,
    englishLanguage().ui,
    (type, name) =>
      getEntriesByType<IsContentItem>(type as ContentType).find(
        (entry) => entry.name === name,
      ) as Record<string, unknown> | undefined,
    nodeNames,
  );
  warnings.forEach((warning) => console.log(`  ~ ${warning}`));
  return errors;
};

const validate = async (name: string): Promise<string[]> => {
  const parsed = modBundleParse(await modDirFiles(name), io);
  (parsed.warnings ?? []).forEach((warning) => console.log(`  ~ ${warning()}`));
  const { bundle, errors } = parsed;
  if (!bundle || errors.length > 0) return errors.map((error) => error());
  if (bundle.translations) return validateTranslations(bundle.translations);
  const applyErrors = modsApplyErrors(modsApply([bundle]));
  if (applyErrors.length > 0) return applyErrors;
  // Checked with the mod applied, so its own entries and map nodes are the English they translate.
  return Object.entries(bundle.localeTranslations ?? {}).flatMap(
    ([locale, translations]) =>
      validateTranslations(translations, liveNodeNames()).map(
        (error) => `i18n/${locale}: ${error}`,
      ),
  );
};

const run = async () => {
  loadCompiledContentFromDisk();
  contentSnapshotBase();
  mapsSnapshotBase();

  let failed = false;
  for (const name of modDirs(process.argv[2])) {
    console.log(`${name}:`);
    const errors = await validate(name);
    failed ||= errors.length > 0;
    if (errors.length === 0) console.log('  OK');
    errors.forEach((error) => console.log(`  - ${error}`));
  }
  if (failed) process.exit(1);
};

run();
