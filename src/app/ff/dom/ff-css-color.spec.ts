import { ffCssColorCacheClear, ffCssColorVar } from '@ff/dom/ff-css-color';
import { afterEach, describe, expect, it } from 'vitest';

describe('ffCssColorVar', () => {
  afterEach(() => {
    document.documentElement.style.removeProperty('--test-color');
    ffCssColorCacheClear();
  });

  it('falls back to white without caching an unset variable', () => {
    expect(ffCssColorVar('--test-color')).toBe('#ffffff');
    document.documentElement.style.setProperty('--test-color', '#123456');
    expect(ffCssColorVar('--test-color')).toBe('#123456');
  });

  it('keeps the cached value until the cache is cleared', () => {
    document.documentElement.style.setProperty('--test-color', '#123456');
    expect(ffCssColorVar('--test-color')).toBe('#123456');

    document.documentElement.style.setProperty('--test-color', '#abcdef');
    expect(ffCssColorVar('--test-color')).toBe('#123456');

    ffCssColorCacheClear();
    expect(ffCssColorVar('--test-color')).toBe('#abcdef');
  });
});
