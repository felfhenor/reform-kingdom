import { CHAOS_LEVEL_BAND } from '@helpers/config';
import { rngShuffle } from '@helpers/rng';
import type { ChaosTable } from '@interfaces';
import { groupBy, sortBy, uniq } from 'es-toolkit/compat';
import type { PRNG } from 'seedrandom';

export function chaosLevelBand(level: number): number {
  return Math.floor(level / CHAOS_LEVEL_BAND);
}

// Ids are sorted first so a seed gives the same table whatever order content loaded in.
export function chaosShuffleBuckets<T extends string>(
  ids: T[],
  bucketOf: (id: T) => string,
  rng: PRNG,
): ChaosTable<T> {
  const buckets = groupBy(sortBy(uniq(ids)), bucketOf);
  const entries = Object.values(buckets).flatMap((bucket) => {
    const shuffled = rngShuffle(bucket, rng);
    return bucket
      .map((id, index) => [id, shuffled[index]] as [T, T])
      .filter(([from, to]) => from !== to);
  });

  return Object.fromEntries(entries) as ChaosTable<T>;
}

export function chaosMinLevels<T extends string>(
  appearances: [T, number][],
): Partial<Record<T, number>> {
  const levels: Partial<Record<T, number>> = {};
  appearances.forEach(([id, level]) => {
    levels[id] = Math.min(levels[id] ?? level, level);
  });
  return levels;
}
