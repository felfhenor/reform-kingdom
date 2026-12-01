import {
  i18nCanonicalLocale,
  i18nLanguageParse,
} from '@helpers/i18n/i18n-parse';
import { modFileText, modParseData } from '@helpers/mod/mod-file-data';
import type { I18nLanguageData, ModBundleParseIO, ModFile } from '@interfaces';

// Same layout and parser as the game's own gamedata/i18n/<locale> folders.
export function modTranslationsParse(
  files: ModFile[],
  contentTypes: string[],
  io: ModBundleParseIO,
  errors: string[],
): I18nLanguageData | undefined {
  const docs: Record<string, unknown> = {};
  files.forEach((file) => {
    const path = /^i18n\/(.+\.ya?ml)$/.exec(file.path)?.[1];
    // A translator may leave a file empty; that's "nothing translated", not an error.
    if (path && modFileText(file).trim() !== '') {
      docs[path] = modParseData(file, io);
    }
  });

  const result = i18nLanguageParse(docs, contentTypes);
  errors.push(...result.errors.map((error) => `i18n: ${error}`));
  return result.language;
}

const LOCALE_FOLDER = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

// Which locale an i18n/<folder>/ is for, or why the game skips it.
function modLocaleFolder(folder: string): { locale?: string; skip?: string } {
  if (folder === 'en') return { skip: 'English comes from the entries' };
  const locale = LOCALE_FOLDER.test(folder)
    ? i18nCanonicalLocale(folder)
    : undefined;
  if (locale !== folder)
    return {
      skip: `"${folder}" isn't a locale folder (like fr or pt-BR)`,
    };
  return { locale };
}

// A content mod's text per language: i18n/<locale>/ in the game's split layout, minus language.yml and ui.yml.
export function modLocaleTranslationsParse(
  files: ModFile[],
  contentTypes: string[],
  io: ModBundleParseIO,
  errors: string[],
  warnings: string[],
): Record<string, I18nLanguageData> {
  const docs: Record<string, Record<string, unknown>> = {};
  const skipped = new Set<string>();
  files.forEach((file) => {
    if (!/^i18n\/.+\.ya?ml$/.test(file.path)) return;
    const [, folder, path] = /^i18n\/([^/]+)\/(.+)$/.exec(file.path) ?? [];
    if (!folder) {
      warnings.push(
        `${file.path}: skipped; a mod's translations go in i18n/<locale>/, like i18n/fr/content/item.yml.`,
      );
      return;
    }
    const { locale, skip } = modLocaleFolder(folder);
    if (skip || !locale) {
      if (!skipped.has(folder))
        warnings.push(`i18n/${folder}/: skipped; ${skip}.`);
      skipped.add(folder);
      return;
    }
    if (path === 'language.yml') {
      warnings.push(
        `${file.path}: skipped; the folder's name says which language it is.`,
      );
      return;
    }
    if (path === 'ui.yml') {
      warnings.push(
        `${file.path}: skipped; a content mod can't change the game's interface text.`,
      );
      return;
    }
    if (modFileText(file).trim() === '') return;
    (docs[locale] ??= {})[path] = modParseData(file, io);
  });
  const out: Record<string, I18nLanguageData> = {};
  Object.entries(docs).forEach(([locale, localeDocs]) => {
    const result = i18nLanguageParse(localeDocs, contentTypes, {
      locale,
      languageName: locale,
    });
    errors.push(...result.errors.map((error) => `i18n/${locale}: ${error}`));
    if (result.language) out[locale] = result.language;
  });
  return out;
}
