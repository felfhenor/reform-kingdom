import {
  enumLabel,
  i18nLabels,
  i18nLayersApply,
  i18nLocale,
  i18nNumber,
  i18nNumberSymbols,
  t,
  tPlural,
} from '@helpers/i18n/i18n';
import type { I18nKey, I18nPluralKey } from '@interfaces';
import { afterEach, describe, expect, it } from 'vitest';

import { i18nLanguageLayer, i18nResetToEnglish } from '@/testing/i18n';

function key(k: string) {
  return k as I18nKey;
}
function pluralKey(k: string) {
  return k as I18nPluralKey;
}

afterEach(() => i18nResetToEnglish());

describe('t', () => {
  it('fills placeholders and leaves unknown ones as written', () => {
    i18nLayersApply([
      i18nLanguageLayer({ ui: { greet: 'Hi {{ name }}, {{ other }}' } }),
    ]);

    expect(t(key('greet'), { name: 'Ana' })).toBe('Hi Ana, {{ other }}');
  });

  it('shows the key when no layer has the text', () => {
    i18nLayersApply([i18nLanguageLayer({})]);

    expect(t(key('missing.key'))).toBe('missing.key');
  });

  it('lets later layers override earlier ones line by line', () => {
    i18nLayersApply([
      i18nLanguageLayer({ locale: 'en', ui: { a: 'A', b: 'B' } }),
      i18nLanguageLayer({ ui: { b: 'Bé' } }),
    ]);

    expect([t(key('a')), t(key('b'))]).toEqual(['A', 'Bé']);
    expect(i18nLocale()).toBe('fr');
  });

  it('reads the real English text in specs', () => {
    expect(t('options.language.title')).toBe('Language');
  });
});

describe('tPlural', () => {
  const forms = {
    'item.one': '{{ count }} item',
    'item.other': '{{ count }} items',
  };

  it('picks the form for the count', () => {
    i18nLayersApply([i18nLanguageLayer({ locale: 'en', ui: forms })]);

    expect(tPlural(pluralKey('item'), 1)).toBe('1 item');
    expect(tPlural(pluralKey('item'), 3)).toBe('3 items');
  });

  it('follows the locale rules, so French zero is singular', () => {
    i18nLayersApply([i18nLanguageLayer({ ui: forms })]);

    expect(tPlural(pluralKey('item'), 0)).toBe('0 item');
  });

  it('falls back to the other form', () => {
    i18nLayersApply([
      i18nLanguageLayer({ locale: 'en', ui: { 'x.other': 'many' } }),
    ]);

    expect(tPlural(pluralKey('x'), 1)).toBe('many');
  });
});

describe('i18nNumber', () => {
  it.each([
    ['groups thousands', { value: 1234567, expected: '1,234,567' }],
    ['keeps up to three decimals', { value: 18.4567, expected: '18.457' }],
    ['keeps the sign', { value: -1234.5, expected: '-1,234.5' }],
  ])('%s', (_title, { value, expected }) => {
    expect(i18nNumber(value)).toBe(expected);
  });

  it('follows the game language', () => {
    i18nLayersApply([i18nLanguageLayer({ locale: 'de' })]);

    expect(i18nNumber(1234567.5)).toBe('1.234.567,5');
  });
});

describe('i18nNumberSymbols', () => {
  it.each([
    ['English', { locale: 'en', expected: { decimal: '.', group: ',' } }],
    ['German', { locale: 'de', expected: { decimal: ',', group: '.' } }],
  ])('%s', (_title, { locale, expected }) => {
    i18nLayersApply([i18nLanguageLayer({ locale })]);

    expect(i18nNumberSymbols()).toEqual(expected);
  });
});

describe('enumLabel', () => {
  it('labels a known value and shows unknown ones as written', () => {
    expect(enumLabel('rarity', 'Rare')).toBe('Rare');
    expect(enumLabel('rarity', 'Modded')).toBe('Modded');
  });
});

describe('i18nLabels', () => {
  const labels = i18nLabels('enum.rarity', ['Common', 'Rare'] as const);

  it('reads each label at lookup time, so a later language applies', () => {
    expect(labels.Rare).toBe('Rare');
    i18nLayersApply([
      i18nLanguageLayer({ ui: { 'enum.rarity.Rare': 'Rare (fr)' } }),
    ]);

    expect(labels.Rare).toBe('Rare (fr)');
  });

  it('enumerates only its keys', () => {
    expect(Object.keys(labels)).toEqual(['Common', 'Rare']);
    expect(Object.values(labels)).toEqual(['Common', 'Rare']);
    expect('Rare' in labels).toBe(true);
    expect((labels as Record<string, string>)['Epic']).toBeUndefined();
  });
});
