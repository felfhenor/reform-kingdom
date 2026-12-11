import { chaosShuffleBuckets } from '@helpers/chaos/chaos-shuffle';
import { rngSeeded } from '@helpers/rng';
import { sortBy } from 'es-toolkit/compat';
import { describe, expect, it } from 'vitest';

const ids = ['a1', 'a2', 'a3', 'a4', 'b1', 'b2', 'b3', 'b4'];
function bucketOf(id: string): string {
  return id[0];
}
const seeds = Array.from({ length: 20 }, (_, index) => `seed-${index}`);

describe('chaosShuffleBuckets', () => {
  it('only swaps ids that share a bucket', () => {
    const entries = seeds.flatMap((seed) =>
      Object.entries(chaosShuffleBuckets(ids, bucketOf, rngSeeded(seed))),
    );

    expect(entries.length).toBeGreaterThan(0);
    expect(
      entries.every(([from, to]) => bucketOf(from) === bucketOf(to as string)),
    ).toBe(true);
  });

  it('gives every shuffled id exactly one slot', () => {
    seeds.forEach((seed) => {
      const table = chaosShuffleBuckets(ids, bucketOf, rngSeeded(seed));
      expect(sortBy(Object.values(table))).toEqual(sortBy(Object.keys(table)));
    });
  });

  it('gives the same table for a seed whatever order the ids arrive in', () => {
    expect(
      chaosShuffleBuckets([...ids].reverse(), bucketOf, rngSeeded('seed')),
    ).toEqual(chaosShuffleBuckets(ids, bucketOf, rngSeeded('seed')));
  });
});
