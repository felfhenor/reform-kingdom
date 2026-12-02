import { contentSnapshotBase } from '@helpers/content/content';
import { i18nLocale, t } from '@helpers/i18n/i18n';
import { contentText } from '@helpers/i18n/i18n-content';
import {
  languageChoice,
  languageEnglishOnlyApply,
  languageModApply,
  setI18nBaseLayers,
} from '@helpers/i18n/i18n-language';
import { setModLocaleTables } from '@helpers/mod/mod-i18n';
import { setOption } from '@helpers/state-options';
import type {
  I18nKey,
  I18nLanguageData,
  IsContentItem,
  LanguageChoice,
} from '@interfaces';
import { afterEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import {
  i18nEnglishLayer,
  i18nLanguageLayer,
  i18nResetToEnglish,
} from '@/testing/i18n';

function key(k: string) {
  return k as I18nKey;
}

afterEach(() => {
  setOption('language', { source: 'base', locale: 'en' });
  setI18nBaseLayers([]);
  i18nResetToEnglish();
});

describe('languageChoice', () => {
  it('defaults to English when the option was never saved', () => {
    setOption('language', undefined as unknown as LanguageChoice);

    expect(languageChoice()).toEqual({ source: 'base', locale: 'en' });
  });
});

describe('layering', () => {
  const english = { ...i18nEnglishLayer(), ui: { a: 'A', b: 'B', c: 'C' } };
  const shippedFrench = i18nLanguageLayer({ ui: { b: 'B fr', c: 'C fr' } });
  const modFrench = i18nLanguageLayer({ ui: { c: 'C mod' } });

  it('puts a mod on top of English and the shipped locale', () => {
    setI18nBaseLayers([english, shippedFrench]);
    languageModApply(modFrench);

    expect([t(key('a')), t(key('b')), t(key('c'))]).toEqual([
      'A',
      'B fr',
      'C mod',
    ]);
  });

  it('can fall back to English alone', () => {
    setI18nBaseLayers([english, shippedFrench]);
    languageEnglishOnlyApply();

    expect(t(key('b'))).toBe('B');
  });
});

describe('content mod translations', () => {
  const den = {
    id: 'den',
    name: 'Den',
    __type: 'encounter',
    description: 'Old.',
  } as unknown as IsContentItem;
  const changedDen = { ...den, description: 'New.' } as IsContentItem;
  const translationMod = i18nLanguageLayer({
    content: { encounter: { Den: { name: 'Antre', description: 'Vieux.' } } },
  });

  function patchedRun(own: Record<string, I18nLanguageData>) {
    seedContent([den]);
    contentSnapshotBase();
    seedContent([changedDen]);
    setModLocaleTables([own]);
  }

  afterEach(() => {
    setModLocaleTables([]);
    seedContent([]);
    contentSnapshotBase();
  });

  it("shows a mod's changed text in its English until the mod translates it", () => {
    patchedRun({});
    setI18nBaseLayers([i18nEnglishLayer()]);
    languageModApply(translationMod);

    expect(contentText(changedDen, 'description')).toBe('New.');
    expect(contentText(changedDen, 'name')).toBe('Antre');
  });

  it("lets the mod's own line beat a translation mod's stale one", () => {
    patchedRun({
      fr: i18nLanguageLayer({
        content: { encounter: { Den: { description: 'Nouveau.' } } },
      }),
    });
    setI18nBaseLayers([i18nEnglishLayer()]);
    languageModApply(translationMod);

    expect(contentText(changedDen, 'description')).toBe('Nouveau.');
  });

  it('applies a locale only while it is the active one', () => {
    patchedRun({
      fr: i18nLanguageLayer({
        content: { encounter: { Den: { description: 'Nouveau.' } } },
      }),
    });
    setI18nBaseLayers([i18nEnglishLayer()]);
    languageEnglishOnlyApply();

    expect(contentText(changedDen, 'description')).toBe('New.');
    expect(i18nLocale()).toBe('en');
  });

  it('follows the applied mods as they change', () => {
    seedContent([den]);
    contentSnapshotBase();
    setI18nBaseLayers([i18nEnglishLayer(), i18nLanguageLayer({})]);
    languageModApply(i18nLanguageLayer({}));
    expect(contentText(den, 'name')).toBe('Den');

    setModLocaleTables([
      {
        fr: i18nLanguageLayer({
          content: { encounter: { Den: { name: 'Tanière' } } },
        }),
      },
    ]);
    expect(contentText(den, 'name')).toBe('Tanière');
    setModLocaleTables([]);
    expect(contentText(den, 'name')).toBe('Den');
  });
});
