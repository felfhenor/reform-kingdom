import { ensureHappening } from '@helpers/content/ensure-happening';
import {
  happeningTicksLeft,
  isHappeningHiddenSource,
} from '@helpers/happening/happening-content';
import type { HappeningId } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';

const active = { happeningId: 'h' as HappeningId, spawnedAtTick: 100 };

describe('happeningTicksLeft', () => {
  it('counts down to zero and stays there', () => {
    const happening = ensureHappening({ lifetime: 50 });

    expect(happeningTicksLeft(happening, active, 120)).toBe(30);
    expect(happeningTicksLeft(happening, active, 200)).toBe(0);
  });

  it('has no timer when it stays until resolved', () => {
    expect(
      happeningTicksLeft(ensureHappening({}), active, 120),
    ).toBeUndefined();
  });
});

describe('isHappeningHiddenSource', () => {
  it('hides only sources from a happening with hidden rewards', () => {
    seedContent([
      ensureHappening({
        id: 'a' as HappeningId,
        name: 'Peddler',
        hideRewards: true,
      }),
      ensureHappening({ id: 'b' as HappeningId, name: 'Cart' }),
    ]);

    expect(isHappeningHiddenSource({ type: 'node', name: 'Peddler' })).toBe(
      true,
    );
    expect(isHappeningHiddenSource({ type: 'node', name: 'Cart' })).toBe(false);
  });
});
