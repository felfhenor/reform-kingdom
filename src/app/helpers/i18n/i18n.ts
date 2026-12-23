import type { Signal } from '@angular/core';
import { computed, signal } from '@angular/core';
import { ffFillPlaceholders } from '@felfhenor/ui/core';
import type {
  I18nContentTranslations,
  I18nEnumGroup,
  I18nFlatStrings,
  I18nKey,
  I18nLanguageData,
  I18nListType,
  I18nParams,
  I18nPluralKey,
} from '@interfaces';
import { merge } from 'es-toolkit/compat';

// A fixed list, or one that follows the language and the applied mods; every table below derives from it.
const _i18nLayerSource = signal<Signal<I18nLanguageData[]>>(signal([]));
const i18nLayers = computed(() => _i18nLayerSource()());

const _i18nLocale = computed(() => i18nLayers().at(-1)?.locale ?? 'en');
export const i18nLocale: Signal<string> = _i18nLocale;

const _i18nUi = computed<I18nFlatStrings>(() =>
  Object.assign({}, ...i18nLayers().map((layer) => layer.ui)),
);
const _i18nContent = computed<I18nContentTranslations>(() =>
  merge({}, ...i18nLayers().map((layer) => layer.content)),
);
export const i18nContent: Signal<I18nContentTranslations> = _i18nContent;

const _i18nNodes = computed<I18nFlatStrings>(() =>
  Object.assign({}, ...i18nLayers().map((layer) => layer.nodes)),
);
export const i18nNodes: Signal<I18nFlatStrings> = _i18nNodes;

// Later layers win, so English goes first and a partial translation falls back to it line by line.
export function i18nLayersApply(layers: I18nLanguageData[]): void {
  _i18nLayerSource.set(signal(layers));
}

export function i18nLayersFollow(layers: Signal<I18nLanguageData[]>): void {
  _i18nLayerSource.set(layers);
}

export function t(key: I18nKey, params?: I18nParams): string {
  // Content prose with Mustache sections still goes through combatFormatMessage.
  return ffFillPlaceholders(_i18nUi()[key] ?? key, params);
}

// Label tables are created when their module loads, before any language does, so each read looks its text up then.
export function i18nLabels<K extends string>(
  prefix: string,
  keys: readonly K[],
): Record<K, string> {
  const label = (key: K) => t(`${prefix}.${key}` as I18nKey);
  const isKey = (key: string | symbol): key is K =>
    typeof key === 'string' && keys.includes(key as K);
  return new Proxy({} as Record<K, string>, {
    get: (_, key) => (isKey(key) ? label(key) : undefined),
    has: (_, key) => isKey(key),
    ownKeys: () => [...keys],
    getOwnPropertyDescriptor: (_, key) =>
      isKey(key)
        ? { enumerable: true, configurable: true, value: label(key) }
        : undefined,
  });
}

// Enum values double as keys; a value with no label (e.g. added by a mod) shows as itself.
export function enumLabel(group: I18nEnumGroup, value: string): string {
  const key = `enum.${group}.${value}` as I18nKey;
  const text = t(key);
  return text === key ? value : text;
}

const pluralRulesByLocale = new Map<string, Intl.PluralRules>();

function i18nPluralRules(): Intl.PluralRules {
  const locale = _i18nLocale();
  let rules = pluralRulesByLocale.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRulesByLocale.set(locale, rules);
  }
  return rules;
}

export function i18nNumber(value: number): string {
  return value.toLocaleString(_i18nLocale());
}

export function i18nNumberSymbols(): { decimal: string; group: string } {
  const parts = new Intl.NumberFormat(_i18nLocale()).formatToParts(1234567.8);
  const symbol = (type: Intl.NumberFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  return { decimal: symbol('decimal') ?? '.', group: symbol('group') ?? ',' };
}

export function tPlural(
  key: I18nPluralKey,
  count: number,
  params?: I18nParams,
): string {
  const ui = _i18nUi();
  const form = i18nPluralRules().select(count);
  const template = ui[`${key}.${form}`] ?? ui[`${key}.other`] ?? key;
  return ffFillPlaceholders(template, {
    count: i18nNumber(count),
    ...params,
  });
}

export function i18nList(items: string[], type: I18nListType): string {
  return new Intl.ListFormat(_i18nLocale(), {
    type: type === 'and' ? 'conjunction' : 'disjunction',
  }).format(items);
}
