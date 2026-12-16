// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// test-setup.ts mocks this module globally; this spec tests the real one.
vi.unmock('@helpers/engine/signal');

vi.mock('es-toolkit', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  delay: vi.fn(() => Promise.resolve()),
}));

vi.mock('@helpers/engine/idb', () => ({
  idbIsAvailable: vi.fn(() => true),
  idbGet: vi.fn(),
  idbPut: vi.fn(() => Promise.resolve()),
}));

vi.mock('@felfhenor/core', async (importOriginal) =>
  (await import('@/testing/core')).coreMock(importOriginal),
);

import { error } from '@felfhenor/core';
import { idbGet, idbPut } from '@helpers/engine/idb';
import { indexedDbSignal, localStorageSignal } from '@helpers/engine/signal';

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('indexedDbSignal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads the stored value', async () => {
    vi.mocked(idbGet).mockResolvedValueOnce('stored');
    const onLoad = vi.fn();

    const value = indexedDbSignal('key', 'initial', onLoad);
    await flush();

    expect(value()).toBe('stored');
    expect(onLoad).toHaveBeenCalledExactlyOnceWith('stored');
  });

  it('falls back to the initial value when nothing is stored', async () => {
    vi.mocked(idbGet).mockResolvedValueOnce(undefined);
    const onLoad = vi.fn();

    indexedDbSignal('key', 'initial', onLoad);
    await flush();

    expect(onLoad).toHaveBeenCalledExactlyOnceWith('initial');
  });

  it('retries a failed read before giving up', async () => {
    vi.mocked(idbGet)
      .mockRejectedValueOnce(new Error('busy'))
      .mockResolvedValueOnce('stored');
    const onLoad = vi.fn();
    const onError = vi.fn();

    indexedDbSignal('key', 'initial', onLoad, onError);
    await flush();

    expect(idbGet).toHaveBeenCalledTimes(2);
    expect(onLoad).toHaveBeenCalledWith('stored');
    expect(onError).not.toHaveBeenCalled();
  });

  it('reports an error, not a load, after every read attempt fails', async () => {
    const failure = new Error('gone');
    vi.mocked(idbGet).mockRejectedValue(failure);
    const onLoad = vi.fn();
    const onError = vi.fn();

    indexedDbSignal('key', 'initial', onLoad, onError);
    await flush();

    expect(idbGet).toHaveBeenCalledTimes(3);
    expect(onLoad).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledExactlyOnceWith(failure);

    vi.mocked(idbGet).mockReset();
  });

  it('does not write anything before the initial read finishes', () => {
    vi.mocked(idbGet).mockReturnValueOnce(new Promise(() => undefined));

    const value = indexedDbSignal('key', 'initial');
    value.set('early');

    expect(idbPut).not.toHaveBeenCalled();
  });

  it('reports a failed write', async () => {
    vi.mocked(idbGet).mockResolvedValueOnce('stored');
    const failure = new Error('quota');
    vi.mocked(idbPut).mockRejectedValueOnce(failure);
    const onSaveError = vi.fn();

    const value = indexedDbSignal(
      'key',
      'initial',
      undefined,
      undefined,
      onSaveError,
    );
    await flush();
    value.set('next');
    await flush();

    expect(onSaveError).toHaveBeenCalledExactlyOnceWith(failure);
  });

  it('flush waits for the newest of several writes to land', async () => {
    vi.mocked(idbGet).mockResolvedValueOnce('stored');
    let finishWrite = () => undefined as void;
    vi.mocked(idbPut)
      .mockResolvedValueOnce(undefined)
      .mockReturnValueOnce(
        new Promise<void>((resolve) => (finishWrite = resolve)),
      );

    const value = indexedDbSignal('key', 'initial');
    await flush();
    value.set('first');
    value.set('second');

    let result: boolean | undefined;
    void value.flush().then((saved) => (result = saved));
    await flush();
    expect(result).toBeUndefined();

    finishWrite();
    await flush();
    expect(result).toBe(true);
  });

  it('flush resolves false instead of rejecting when the write fails', async () => {
    vi.mocked(idbGet).mockResolvedValueOnce('stored');
    vi.mocked(idbPut).mockRejectedValueOnce(new Error('quota'));

    const value = indexedDbSignal('key', 'initial');
    await flush();
    value.set('next');

    await expect(value.flush()).resolves.toBe(false);
  });

  it('flush resolves true when no write has been attempted', async () => {
    vi.mocked(idbGet).mockReturnValueOnce(new Promise(() => undefined));

    const value = indexedDbSignal('key', 'initial');
    value.set('early');

    await expect(value.flush()).resolves.toBe(true);
  });
});

describe('localStorageSignal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const store = new Map<string, string>();
    vi.mocked(localStorage.getItem).mockImplementation(
      (key) => store.get(key) ?? null,
    );
    vi.mocked(localStorage.setItem).mockImplementation((key, value) => {
      store.set(key, String(value));
    });
  });

  it('stores undefined as an empty string and reads it back', () => {
    const value = localStorageSignal<string | undefined>('key', 'initial');
    value.set(undefined);

    expect(localStorage.getItem('key')).toBe('');
    expect(localStorageSignal('key', 'initial')()).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
  });

  it('reads a legacy "undefined" value without logging a parse error', () => {
    localStorage.setItem('key', 'undefined');

    expect(localStorageSignal('key', 'initial')()).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
  });

  it('keeps the value in memory where there is no localStorage', () => {
    vi.stubGlobal('localStorage', undefined);
    const value = localStorageSignal('key', 1);
    value.set(2);
    vi.unstubAllGlobals();

    expect(value()).toBe(2);
  });

  it('round-trips a JSON value', () => {
    localStorageSignal('key', { a: 1 }).set({ a: 2 });

    expect(localStorageSignal('key', { a: 1 })()).toEqual({ a: 2 });
  });

  describe('with a persist delay', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('updates the value at once but writes only the latest value once the delay passes', () => {
      const value = localStorageSignal('key', 0, undefined, {
        persistDelayMs: 100,
      });
      vi.mocked(localStorage.setItem).mockClear();

      value.set(1);
      value.update((n) => n + 1);

      expect(value()).toBe(2);
      expect(localStorage.setItem).not.toHaveBeenCalled();

      vi.advanceTimersByTime(100);

      expect(localStorage.setItem).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('key')).toBe('2');
    });

    it('writes a pending value as soon as the page is hidden', () => {
      const value = localStorageSignal('key', 0, undefined, {
        persistDelayMs: 100,
      });
      value.set(5);

      window.dispatchEvent(new Event('pagehide'));

      expect(localStorage.getItem('key')).toBe('5');
    });
  });
});
