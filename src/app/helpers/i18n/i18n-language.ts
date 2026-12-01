import type { Signal } from '@angular/core';
import { computed, signal } from '@angular/core';
import { i18nLayersFollow } from '@helpers/i18n/i18n';
import { i18nStaleDrop, i18nStaleFields } from '@helpers/i18n/i18n-stale';
import { modLocaleTables } from '@helpers/mod/mod-i18n';
import { getOption, setOption } from '@helpers/state-options';
import type {
  I18nLanguageData,
  I18nLanguageInfo,
  LanguageChoice,
} from '@interfaces';

export const I18N_BASE_LOCALE = 'en';

const _i18nLanguages = signal<I18nLanguageInfo[]>([]);
export const i18nLanguages: Signal<I18nLanguageInfo[]> =
  _i18nLanguages.asReadonly();

const _i18nBaseLayers = signal<I18nLanguageData[]>([]);
export const i18nBaseLayers: Signal<I18nLanguageData[]> =
  _i18nBaseLayers.asReadonly();

export function languageDefault(): LanguageChoice {
  return { source: 'base', locale: I18N_BASE_LOCALE };
}

// Options load before the savefile migration fills in new defaults, so this can be unset on older installs.
export function languageChoice(): LanguageChoice {
  return getOption('language') ?? languageDefault();
}

export function languageChoiceKey(choice: LanguageChoice): string {
  return choice.source === 'base'
    ? `base:${choice.locale}`
    : `mod:${choice.modId}`;
}

export function languageReset(): void {
  setOption('language', languageDefault());
}

export function setI18nLanguages(languages: I18nLanguageInfo[]): void {
  _i18nLanguages.set(languages);
}

export function setI18nBaseLayers(layers: I18nLanguageData[]): void {
  _i18nBaseLayers.set(layers);
}

const _i18nModLanguage = signal<I18nLanguageData | undefined>(undefined);
const _i18nEnglishOnly = signal(false);

// English, the game's own locale, the applied content mods' text in that locale, then a translation mod. A mod's
// changed text drops the older translations of it, so it shows in the mod's English until the mod translates it.
const i18nComposedLayers = computed(() => {
  const englishOnly = _i18nEnglishOnly();
  const base = englishOnly ? _i18nBaseLayers().slice(0, 1) : _i18nBaseLayers();
  const translation = englishOnly ? undefined : _i18nModLanguage();
  const locale = (translation ?? base.at(-1))?.locale ?? I18N_BASE_LOCALE;
  const own = modLocaleTables().flatMap((tables) =>
    tables[locale] ? [tables[locale]] : [],
  );
  const stale = i18nStaleFields();
  const drop = (layer: I18nLanguageData) => i18nStaleDrop(layer, stale);
  return [
    ...base.map(drop),
    ...own,
    ...(translation ? [drop(translation)] : []),
  ];
});

function languageFollow(
  englishOnly: boolean,
  translation?: I18nLanguageData,
): void {
  _i18nEnglishOnly.set(englishOnly);
  _i18nModLanguage.set(translation);
  i18nLayersFollow(i18nComposedLayers);
}

export function languageBaseFollow(): void {
  languageFollow(false);
}

export function languageEnglishOnlyApply(): void {
  languageFollow(true);
}

export function languageModApply(translations: I18nLanguageData): void {
  languageFollow(false, translations);
}
