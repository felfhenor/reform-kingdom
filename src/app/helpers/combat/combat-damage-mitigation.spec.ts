import {
  combatDamageMitigationExpectedValue,
  combatDamageMitigationRoll,
} from '@helpers/combat/combat-damage-mitigation';
import type * as RngHelper from '@helpers/rng';
import { rngUniform } from '@helpers/rng';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/rng', async (importOriginal) => {
  const actual = await importOriginal<typeof RngHelper>();
  return { ...actual, rngUniform: vi.fn() };
});

describe('combatDamageMitigationRoll', () => {
  it('skews toward the ceiling using U^(1/n) at 0 Luck (n=2)', () => {
    vi.mocked(rngUniform).mockReturnValue(0.25);

    expect(combatDamageMitigationRoll(100, 0)).toBeCloseTo(100 * 0.25 ** 0.5);
  });

  it('increases the result for the same roll as Luck rises', () => {
    vi.mocked(rngUniform).mockReturnValue(0.25);

    const lowLuck = combatDamageMitigationRoll(100, 0);
    const highLuck = combatDamageMitigationRoll(100, 100);

    expect(highLuck).toBeGreaterThan(lowLuck);
  });

  it('never rolls below 0 even with negative Luck', () => {
    vi.mocked(rngUniform).mockReturnValue(0);

    expect(combatDamageMitigationRoll(100, -1000)).toBe(0);
  });
});

describe('combatDamageMitigationExpectedValue', () => {
  it('is 2/3 of the ceiling at 0 Luck (n=2), 3/4 at 10 Luck (n=3)', () => {
    expect(combatDamageMitigationExpectedValue(90, 0)).toBeCloseTo(60);
    expect(combatDamageMitigationExpectedValue(80, 10)).toBeCloseTo(60);
  });

  it('is monotonically increasing in Luck', () => {
    const lowLuck = combatDamageMitigationExpectedValue(100, 0);
    const highLuck = combatDamageMitigationExpectedValue(100, 50);

    expect(highLuck).toBeGreaterThan(lowLuck);
  });
});
