// @vitest-environment jsdom
import { LOG_FILE_MAX_ENTRY_LENGTH } from '@helpers/config';
import {
  electronLogWrite,
  logDataToString,
} from '@helpers/engine/electron-log';
import type { WindowWithElectronLogBridge } from '@interfaces';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('logDataToString', () => {
  it.each([
    [
      'joins strings and serializes objects',
      {
        data: ['a', { b: 1 }, [2], 3, null],
        text: 'a {"b":1} [2] 3 null',
      },
    ],
    [
      'keeps undefined and functions readable',
      {
        data: [undefined, () => 1],
        text: 'undefined () => 1',
      },
    ],
    [
      'handles bigints and nested functions',
      {
        data: [{ n: 5n, f: () => 1 }],
        text: '{"n":"5n","f":"[Function]"}',
      },
    ],
  ])('%s', (_title, { data, text }) => {
    expect(logDataToString(data)).toBe(text);
  });

  it('includes the stack and cause of errors', () => {
    const cause = new Error('inner');
    const err = new Error('outer', { cause });

    const text = logDataToString([err]);

    expect(text).toContain('Error: outer');
    expect(text).toContain(err.stack!.split('\n')[1].trim());
    expect(text).toContain('Caused by: Error: inner');
  });

  it('serializes errors nested in objects', () => {
    expect(logDataToString([{ e: new Error('nested') }])).toContain(
      'Error: nested',
    );
  });

  it('marks cycles instead of throwing', () => {
    const cyclic: Record<string, unknown> = { a: 1 };
    cyclic['self'] = cyclic;

    expect(logDataToString([cyclic])).toBe('{"a":1,"self":"[Circular]"}');
  });

  it('serializes shared references that are not cycles', () => {
    const shared = { x: 1 };

    expect(logDataToString([{ a: shared, b: shared }])).toBe(
      '{"a":{"x":1},"b":{"x":1}}',
    );
  });

  it('truncates oversized entries', () => {
    const text = logDataToString(['a'.repeat(LOG_FILE_MAX_ENTRY_LENGTH + 5)]);

    expect(text).toBe(
      `${'a'.repeat(LOG_FILE_MAX_ENTRY_LENGTH)}... [truncated 5 chars]`,
    );
  });
});

describe('electronLogWrite', () => {
  const bridgeWindow = window as WindowWithElectronLogBridge;

  afterEach(() => {
    delete bridgeWindow.reformElectron;
  });

  it('sends the stringified data over the bridge', () => {
    const logWrite = vi.fn();
    bridgeWindow.reformElectron = { logWrite };

    electronLogWrite('warn', 'Test', ['msg', { a: 1 }]);

    expect(logWrite).toHaveBeenCalledWith('warn', 'Test', 'msg {"a":1}');
  });

  it('swallows bridge failures', () => {
    bridgeWindow.reformElectron = {
      logWrite: () => {
        throw new Error('ipc down');
      },
    };

    expect(() => electronLogWrite('error', 'Test', ['x'])).not.toThrow();
  });
});
