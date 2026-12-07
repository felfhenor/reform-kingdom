import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@felfhenor/ui/core', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ffIsPageVisible: vi.fn(),
}));

import { ffIsPageVisible } from '@felfhenor/ui/core';
import {
  heroLevelUpVfx$,
  heroLevelUpVfxEmit,
} from '@helpers/engine/hero-level-up-vfx';

describe('heroLevelUpVfxEmit', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('emits only while the page is visible', () => {
    const received: string[] = [];
    const subscription = heroLevelUpVfx$.subscribe((id) => received.push(id));

    vi.mocked(ffIsPageVisible).mockReturnValue(false);
    heroLevelUpVfxEmit('hidden');
    vi.mocked(ffIsPageVisible).mockReturnValue(true);
    heroLevelUpVfxEmit('visible');
    subscription.unsubscribe();

    expect(received).toEqual(['visible']);
  });
});
