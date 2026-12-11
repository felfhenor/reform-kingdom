import { rngRun, rngRunReset } from '@helpers/rng-run';
import type { RngStream } from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedGamestate } from '@/testing/gamestate';

function load(seed: string, numTicks = 0): void {
  seedGamestate((state) => {
    state.meta.seed = seed;
    state.clock.numTicks = numTicks;
  });
  rngRunReset();
}

function rolls(stream: RngStream, count = 3): number[] {
  const rng = rngRun(stream);
  return Array.from({ length: count }, () => rng());
}

beforeEach(() => load('SEED'));

describe('rngRun', () => {
  it('gives the same rolls for the same seed', () => {
    const first = rolls('happening');
    load('SEED');

    expect(rolls('happening')).toEqual(first);
  });

  it('keeps a stream unaffected by rolls on another stream', () => {
    const untouched = rolls('happening');
    load('SEED');
    rolls('combat', 50);

    expect(rolls('happening')).toEqual(untouched);
  });

  it.each([
    ['gives different rolls for a different seed', 'OTHER', 0],
    ['gives different rolls after loading at a later tick', 'SEED', 500],
  ])('%s', (_title, seed, numTicks) => {
    const base = rolls('loot');
    load(seed, numTicks);

    expect(rolls('loot')).not.toEqual(base);
  });

  it('starts over when the seed changes mid-session', () => {
    const base = rolls('loot');
    seedGamestate((state) => {
      state.meta.seed = 'OTHER';
    });
    rolls('loot');
    seedGamestate((state) => {
      state.meta.seed = 'SEED';
    });

    expect(rolls('loot')).toEqual(base);
  });
});
