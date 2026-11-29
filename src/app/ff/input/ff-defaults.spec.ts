import {
  FF_I18N_DEFAULTS,
  ffReducedMotionDefault,
  ffSelectSearchTextDefault,
  ffTranslateDefault,
} from '@ff/input/ff-defaults';
import type { FFI18nKey } from '@ff/interfaces/ff-input';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('ffReducedMotionDefault', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('follows the prefers-reduced-motion media query', () => {
    const matchMedia = vi.fn((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    expect(ffReducedMotionDefault()).toBe(true);

    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(ffReducedMotionDefault()).toBe(false);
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
