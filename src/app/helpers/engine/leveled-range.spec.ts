import { rangeAtLevel, rangeLabel } from '@helpers/engine/leveled-range';
import { describe, expect, it } from 'vitest';

describe('rangeAtLevel', () => {
  it('returns the raw range unchanged when bonusPerLevel is absent', () => {
    expect(rangeAtLevel({ min: 3, max: 10 }, 1)).toEqual({ min: 3, max: 10 });
    expect(rangeAtLevel({ min: 3, max: 10 }, 20)).toEqual({ min: 3, max: 10 });
  });

  it('adds level * bonusPerLevel to both ends of the range', () => {
    expect(rangeAtLevel({ min: 3, max: 10, bonusPerLevel: 2 }, 4)).toEqual({
      min: 11,
      max: 18,
    });
  });
});

describe('rangeLabel', () => {
  it('renders a "min-max" span when min and max differ', () => {
    expect(rangeLabel({ min: 3, max: 10 })).toBe('3-10');
  });

  it('collapses to a single number when min equals max', () => {
    expect(rangeLabel({ min: 5, max: 5 })).toBe('5');
  });
});
