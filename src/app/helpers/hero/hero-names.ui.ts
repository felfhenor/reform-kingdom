import { t } from '@helpers/i18n/i18n';
import { I18N_BASE_LOCALE, i18nBaseLayers } from '@helpers/i18n/i18n-language';
import { sampleSize, uniq } from 'es-toolkit/compat';

const HERO_NAMES_KEY = 'heroNames.defaults';

export function heroNamesParse(list: string): string[] {
  return uniq(
    list
      .split(',')
      .map((name) => name.trim())
      .filter((name) => name !== ''),
  );
}

function heroNamesTranslated(): string[] {
  const list = t(HERO_NAMES_KEY);
  return list === HERO_NAMES_KEY ? [] : heroNamesParse(list);
}

function heroNamesEnglish(): string[] {
  const english = i18nBaseLayers().find(
    (layer) => layer.locale === I18N_BASE_LOCALE,
  );
  return heroNamesParse(english?.ui[HERO_NAMES_KEY] ?? '');
}

// English tops up a short translated list so a party never repeats a name.
export function heroNamesPick(count: number): string[] {
  const picked = sampleSize(heroNamesTranslated(), count);
  const extra = heroNamesEnglish().filter((name) => !picked.includes(name));
  return [...picked, ...sampleSize(extra, count - picked.length)];
}
