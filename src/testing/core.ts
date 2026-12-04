import type * as Core from '@felfhenor/core';
import { vi } from 'vitest';

type CoreName = keyof typeof Core;

const CORE_LOG_NAMES: CoreName[] = ['debug', 'info', 'log', 'warn', 'error'];

// Core can't be automocked whole, so specs silence its logging (and any extra names) on top of the real module.
export async function coreMock(
  importOriginal: () => Promise<typeof Core>,
  ...extra: CoreName[]
): Promise<typeof Core> {
  const mocks = [...CORE_LOG_NAMES, ...extra].map((name) => [name, vi.fn()]);
  return { ...(await importOriginal()), ...Object.fromEntries(mocks) };
}
