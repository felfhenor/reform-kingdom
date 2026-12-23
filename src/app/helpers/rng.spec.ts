import {
  rngChoiceOther,
  rngChoiceWeighted,
  rngNumberRange,
  rngSeedCode,
  rngSeeded,
  rngShuffle,
  rngSucceedsChance,
} from '@helpers/rng';
import { range, sortBy } from 'es-toolkit/compat';
import type { PRNG } from 'seedrandom';
import { describe, expect, it } from 'vitest';

describe('RNG Helper Functions', () => {
  describe('randomNumberRange', () => {
    it('can roll either end of the range, and only the one value when they match', () => {
      expect(rngNumberRange(5, 10, (() => 0) as PRNG)).toBe(5);
      expect(rngNumberRange(5, 10, (() => 0.9999) as PRNG)).toBe(10);
      expect(rngNumberRange(7, 7, (() => 0.9999) as PRNG)).toBe(7);
      expect(rngNumberRange(2.5, 4.5, (() => 0) as PRNG)).toBe(3);
      expect(rngNumberRange(2.5, 4.5, (() => 0.9999) as PRNG)).toBe(4);
      expect(rngNumberRange(2.3, 2.7, (() => 0.9999) as PRNG)).toBe(2.3);
    });
  });

  describe('succeedsChance', () => {
    it('succeeds when the random value is within the chance, and fails past it', () => {
      expect(rngSucceedsChance(75, (() => 0.5) as PRNG)).toBeTruthy();
      expect(rngSucceedsChance(50, (() => 0.8) as PRNG)).toBeFalsy();
    });
  });

  describe('rngChoiceOther', () => {
    it('never returns the current choice when another exists', () => {
      const rng = rngSeeded('other');
      for (let i = 0; i < 20; i++) {
        expect(rngChoiceOther(['a', 'b'], 'a', rng)).toBe('b');
      }
    });

    it('returns the current choice when it is the only one', () => {
      expect(rngChoiceOther(['a'], 'a', rngSeeded('other'))).toBe('a');
    });
  });

  describe('rngChoiceWeighted', () => {
    it.each([
      ['returns undefined for an empty list', { items: [], weight: 1 }],
      [
        'returns undefined when every weight is zero',
        {
          items: ['a', 'b'],
          weight: 0,
        },
      ],
    ])('%s', (_title, { items, weight }) => {
      expect(
        rngChoiceWeighted(items, () => weight, rngSeeded('test-seed')),
      ).toBeUndefined();
    });

    it('always picks the only item with positive weight', () => {
      const items = [
        { key: 'never', weight: 0 },
        { key: 'always', weight: 5 },
      ];

      for (const seed of ['seed-1', 'seed-2', 'seed-3']) {
        const result = rngChoiceWeighted(
          items,
          (item) => item.weight,
          rngSeeded(seed),
        );
        expect(result?.key).toBe('always');
      }
    });

    it('can pick an item with a fractional weight', () => {
      const items = [
        { key: 'heavy', weight: 1 },
        { key: 'light', weight: 0.5 },
      ];
      const mockRng = (() => 0.9) as PRNG;

      expect(
        rngChoiceWeighted(items, (item) => item.weight, mockRng)?.key,
      ).toBe('light');
    });

    it('never selects an item beyond the cumulative weight range', () => {
      const items = [1, 2, 3];
      const mockRng = (() => 0.999999) as PRNG;
      const result = rngChoiceWeighted(items, (item) => item, mockRng);
      expect(items).toContain(result);
    });
  });

  describe('shufflerng', () => {
    it('should contain all original elements', () => {
      const choices = ['a', 'b', 'c'];
      const result = rngShuffle(choices, rngSeeded('test-seed'));
      expect(result).toHaveLength(choices.length);
      expect(result).toEqual(expect.arrayContaining(choices));
    });

    it('should not modify original array', () => {
      const choices = ['a', 'b', 'c'];
      const original = [...choices];
      rngShuffle(choices, rngSeeded('test-seed'));
      expect(choices).toEqual(original);
    });

    it('keeps every copy of a duplicated value', () => {
      const result = rngShuffle(['a', 'a', 'b', 'b', 'c'], rngSeeded('seed-1'));
      expect(sortBy(result)).toEqual(['a', 'a', 'b', 'b', 'c']);
    });

    // Pinned so existing seeds keep replaying the same way.
    it.each([
      ['seed-1', [2, 4, 3, 5, 7, 9, 8, 6, 0, 1]],
      ['seed-2', [4, 9, 2, 6, 5, 0, 7, 1, 3, 8]],
      ['seed-3', [8, 1, 5, 3, 7, 0, 9, 2, 6, 4]],
    ])('keeps the order %s has always given', (seed, expected) => {
      expect(rngShuffle(range(10), rngSeeded(seed))).toEqual(expected);
    });
  });
});

describe('rngSeedCode', () => {
  it('makes a code of the asked length from characters that are hard to misread', () => {
    const codes = Array.from({ length: 50 }, () => rngSeedCode(12));

    codes.forEach((code) => expect(code).toMatch(/^[A-HJ-NP-Z2-9]{12}$/));
    expect(new Set(codes).size).toBeGreaterThan(1);
  });
});
