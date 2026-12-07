import { HIGH_RISK_LEVELS_ABOVE_PARTY } from '@helpers/config';
import { riskBandForLevelRange } from '@helpers/engine/risk-band';
import { describe, expect, it } from 'vitest';

describe('riskBandForLevelRange', () => {
  it.each([
    [
      'is Low when the range is at or below the party level',
      {
        range: { min: 5, max: 10 },
        band: 'Low',
      },
    ],
    [
      'is Medium when the party can clear the floor but not the ceiling',
      {
        range: { min: 8, max: 12 },
        band: 'Medium',
      },
    ],
    [
      'is High when the floor itself is above the party, within the hard cap',
      {
        range: { min: 16, max: 18 },
        band: 'High',
      },
    ],
  ])('%s', (_title, { range, band }) => {
    expect(riskBandForLevelRange(range, 10)).toBe(band);
  });

  it('is High up to the hard cap above the party and TooHigh one level past it', () => {
    const cap = 10 + HIGH_RISK_LEVELS_ABOVE_PARTY;

    expect(riskBandForLevelRange({ min: cap, max: cap }, 10)).toBe('High');
    expect(riskBandForLevelRange({ min: cap + 1, max: cap + 1 }, 10)).toBe(
      'TooHigh',
    );
  });
});
