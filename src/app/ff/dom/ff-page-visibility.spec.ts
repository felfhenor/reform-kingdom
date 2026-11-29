import { ffIsPageVisible } from '@ff/dom/ff-page-visibility';
import { afterEach, describe, expect, it } from 'vitest';

describe('ffIsPageVisible', () => {
  afterEach(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    });
  });

  it('returns true when the document is not hidden', () => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    });

    expect(ffIsPageVisible()).toBe(true);
  });

  it('returns false when the document is hidden', () => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    });

    expect(ffIsPageVisible()).toBe(false);
  });
});
