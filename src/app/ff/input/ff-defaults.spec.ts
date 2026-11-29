import {
  FF_I18N_DEFAULTS,
  ffFillPlaceholders,
  ffReducedMotionSignal,
  ffSelectSearchTextDefault,
  ffTranslateDefault,
} from '@ff/input/ff-defaults';
import type { FFI18nKey } from '@ff/interfaces/ff-input';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('ffReducedMotionSignal', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts from the prefers-reduced-motion query and follows its changes', () => {
    let onChange: ((event: { matches: boolean }) => void) | undefined;
    const matchMedia = vi.fn((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      addEventListener: (
        _: string,
        cb: (event: { matches: boolean }) => void,
      ) => (onChange = cb),
    }));
    vi.stubGlobal('matchMedia', matchMedia);

    const reduced = ffReducedMotionSignal();
    expect(reduced()).toBe(true);

    onChange?.({ matches: false });
    expect(reduced()).toBe(false);
  });
});

describe('ffTranslateDefault', () => {
  it('returns non-empty English for every key', () => {
    for (const key of Object.keys(FF_I18N_DEFAULTS) as FFI18nKey[]) {
      expect(ffTranslateDefault(key)).not.toBe('');
      expect(ffTranslateDefault(key)).not.toBe(key);
    }
  });
});

describe('ffFillPlaceholders', () => {
  it('fills known placeholders, with or without inner spaces', () => {
    expect(
      ffFillPlaceholders('Page {{ page }} / {{totalPages}}', {
        page: 2,
        totalPages: 5,
      }),
    ).toBe('Page 2 / 5');
  });

  it('keeps placeholders that have no param', () => {
    expect(ffFillPlaceholders('Hi {{ name }}', {})).toBe('Hi {{ name }}');
  });

  it('fills a present null or undefined param as empty', () => {
    expect(
      ffFillPlaceholders('[{{ a }}][{{ b }}]', { a: null, b: undefined }),
    ).toBe('[][]');
  });

  it('translates defaults with params', () => {
    expect(
      ffTranslateDefault('pagePagedGrid.page2', { page: 1, totalPages: 3 }),
    ).toBe('Page 1 / 3');
  });
});

describe('ffSelectSearchTextDefault', () => {
  it('reads the bindLabel path, including nested ones', () => {
    expect(ffSelectSearchTextDefault({ name: 'Sword' }, 'name')).toBe('Sword');
    expect(ffSelectSearchTextDefault({ a: { b: 3 } }, 'a.b')).toBe('3');
  });

  it('stringifies primitives and treats null as empty', () => {
    expect(ffSelectSearchTextDefault('Sword')).toBe('Sword');
    expect(ffSelectSearchTextDefault(5)).toBe('5');
    expect(ffSelectSearchTextDefault(null)).toBe('');
  });

  it('is empty for objects without a usable label', () => {
    expect(ffSelectSearchTextDefault({ name: 'Sword' })).toBe('');
    expect(ffSelectSearchTextDefault({ name: { x: 1 } }, 'name')).toBe('');
  });
});
