import {
  chaosCollectiblesCompletable,
  chaosCollectibleTable,
} from '@helpers/chaos/chaos-keys';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import { ensureCollectible } from '@helpers/content/ensure-item';
import { rngSeeded } from '@helpers/rng';
import type { CollectibleId, EncounterId } from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedWorldNodes } from '@/testing/world';

const [lute, ruby, pebble, web, crown, forgetting] = [
  'lute',
  'ruby',
  'pebble',
  'web',
  'crown',
  'Memory of the Forgetter',
] as CollectibleId[];
const keys = [ruby, web, crown];
const seeds = Array.from({ length: 30 }, (_, index) => `seed-${index}`);

function explore(
  name: string,
  level: number,
  gives: CollectibleId,
  gate: CollectibleId[] = [],
) {
  return ensureEncounter({
    id: name as EncounterId,
    name,
    levelRange: { min: level, max: level },
    invisibleUntilCollectibleIdsFound: gate,
    completionRewards: [ensureDroppedReward({ collectibleId: gives })],
  });
}

// One-tile corridor: every node walls off the ones past it.
beforeEach(() => {
  seedContent([
    ...[lute, ruby, pebble, web, crown, forgetting].map((id) =>
      ensureCollectible({ id, name: id }),
    ),
    explore('Spire', 30, lute),
    explore('Field', 1, ruby),
    explore('Cave', 2, pebble),
    explore('Tower', 5, web, [ruby]),
    explore('Peak', 9, crown, [web]),
    explore('Fane', 20, forgetting, [crown]),
  ]);
  seedWorldNodes(
    ['Kingdom', 'Spire', 'Field', 'Cave', 'Tower', 'Peak', 'Fane'].map(
      (name, x) => ({
        name,
        type: name === 'Kingdom' ? 'Kingdom' : 'ExploreNode',
        x,
      }),
    ),
    [],
    { TestMap: { width: 7, height: 1 } },
  );
});

describe('chaosCollectibleTable', () => {
  it('always leaves the run completable', () => {
    const tables = seeds.map((seed) => chaosCollectibleTable(rngSeeded(seed)));

    expect(tables.some((table) => Object.keys(table).length > 0)).toBe(true);
    expect(tables.every(chaosCollectiblesCompletable)).toBe(true);
  });

  it('never hides a key behind the gate it opens', () => {
    const behindRuby = seeds.flatMap((seed) => {
      const table = chaosCollectibleTable(rngSeeded(seed));
      return [table[web], table[crown]];
    });

    expect(behindRuby).not.toContain(ruby);
  });

  it('keeps keys at or below the level of what they open', () => {
    const spireGifts = seeds.map(
      (seed) => chaosCollectibleTable(rngSeeded(seed))[lute] ?? lute,
    );

    expect(spireGifts.some((gift) => !keys.includes(gift))).toBe(true);
    expect(spireGifts.filter((gift) => keys.includes(gift))).toEqual([]);
  });

  it('leaves the final collectible where it is', () => {
    const tables = seeds.map((seed) => chaosCollectibleTable(rngSeeded(seed)));

    expect(
      tables.some(
        (table) =>
          forgetting in table || Object.values(table).includes(forgetting),
      ),
    ).toBe(false);
  });
});

describe('chaosCollectibleTable after Fel', () => {
  const [relic, idol, ashes] = ['relic', 'idol', 'ashes'] as CollectibleId[];
  const postFel = [relic, idol, ashes];

  beforeEach(() => {
    seedContent([
      ...[lute, ruby, pebble, web, crown, forgetting].map((id) =>
        ensureCollectible({ id, name: id }),
      ),
      ...postFel.map((id) =>
        ensureCollectible({ id, name: id, postFel: true }),
      ),
      explore('Field', 1, ruby),
      explore('Cave', 2, pebble),
      explore('Tower', 5, web, [ruby]),
      explore('Fane', 20, forgetting, [web]),
      explore('Crypt', 70, relic, [forgetting]),
      explore('Hive', 70, idol, [forgetting]),
      explore('Maw', 70, ashes, [forgetting, relic]),
    ]);
    seedWorldNodes(
      ['Kingdom', 'Field', 'Cave', 'Tower', 'Fane', 'Crypt', 'Hive', 'Maw'].map(
        (name, x) => ({
          name,
          type: name === 'Kingdom' ? 'Kingdom' : 'ExploreNode',
          x,
        }),
      ),
      [],
      { TestMap: { width: 8, height: 1 } },
    );
  });

  it('shuffles post-Fel collectibles only among themselves and stays completable', () => {
    const tables = seeds.map((seed) => chaosCollectibleTable(rngSeeded(seed)));
    const swaps = tables.flatMap((table) => Object.entries(table));

    expect(
      swaps.some(([from]) => postFel.includes(from as CollectibleId)),
    ).toBe(true);
    expect(
      swaps.every(
        ([from, to]) =>
          postFel.includes(from as CollectibleId) ===
          postFel.includes(to as CollectibleId),
      ),
    ).toBe(true);
    expect(tables.every(chaosCollectiblesCompletable)).toBe(true);
  });

  it('rejects a table that hides a post-Fel key behind its own gate', () => {
    expect(
      chaosCollectiblesCompletable({ [relic]: ashes, [ashes]: relic }),
    ).toBe(false);
  });
});

describe('chaosCollectiblesCompletable', () => {
  it('rejects a table that puts a key behind its own gate', () => {
    expect(chaosCollectiblesCompletable({ [web]: ruby, [ruby]: web })).toBe(
      false,
    );
  });
});

describe('chaosCollectibleTable on a long chain of locks', () => {
  const chain = ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'] as CollectibleId[];
  const junk = 'junk' as CollectibleId;

  beforeEach(() => {
    const names = ['Shed', ...chain.map((_, index) => `Lock${index}`)];
    seedContent([
      ...[junk, ...chain].map((id) => ensureCollectible({ id, name: id })),
      explore('Shed', 1, junk),
      ...chain.map((key, index) =>
        explore(`Lock${index}`, 1, key, index > 0 ? [chain[index - 1]] : []),
      ),
    ]);
    seedWorldNodes(
      ['Kingdom', ...names].map((name, x) => ({
        name,
        type: name === 'Kingdom' ? 'Kingdom' : 'ExploreNode',
        x,
      })),
      [],
      { TestMap: { width: names.length + 1, height: 1 } },
    );
  });

  // Random placement almost never solves this, so only assumed fill finds a table every time.
  it('finds a shuffled, completable table for every seed', () => {
    const tables = seeds.map((seed) => chaosCollectibleTable(rngSeeded(seed)));

    expect(tables.filter((table) => Object.keys(table).length === 0)).toEqual(
      [],
    );
    expect(tables.every(chaosCollectiblesCompletable)).toBe(true);
  });
});
