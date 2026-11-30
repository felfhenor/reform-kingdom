import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@felfhenor/ui/core', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ffIsPageVisible: vi.fn(),
}));

import {
  heroLevelUpVfx$,
  heroLevelUpVfxEmit,
} from '@helpers/engine/hero-level-up-vfx';
import { ffIsPageVisible } from '@felfhenor/ui/core';

describe('heroLevelUpVfxEmit', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('emits the character id to subscribers while the page is visible', () => {
    vi.mocked(ffIsPageVisible).mockReturnValue(true);
    const received: string[] = [];
    const subscription = heroLevelUpVfx$.subscribe((id) => received.push(id));

    heroLevelUpVfxEmit('hero-1');
    subscription.unsubscribe();

    expect(received).toEqual(['hero-1']);
  });

  it('drops the event while the page is hidden', () => {
    vi.mocked(ffIsPageVisible).mockReturnValue(false);
    const received: string[] = [];
    const subscription = heroLevelUpVfx$.subscribe((id) => received.push(id));

    heroLevelUpVfxEmit('hero-1');
    subscription.unsubscribe();

    expect(received).toEqual([]);
  });
});
