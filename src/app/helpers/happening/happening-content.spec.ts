import { ensureHappening } from '@helpers/content/ensure-happening';
import { happeningTicksLeft } from '@helpers/happening/happening-content';
import type { HappeningId } from '@interfaces';
import { describe, expect, it } from 'vitest';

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
