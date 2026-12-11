import { chaosGenerate } from '@helpers/chaos/chaos-generate';
import {
  CRIMSON_LUCRE_NAME,
  GOLD_COIN_NAME,
  MEMORY_FLUX_NAME,
  REFORGE_REAGENT_NAME,
  TRADER_TOKEN_NAME,
} from '@helpers/config';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import { ensureItem } from '@helpers/content/ensure-item';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { defaultChaosState } from '@helpers/defaults';
import type {
  EncounterId,
  GlobalEffectSums,
  ItemId,
  MonsterId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

const monsterIds = ['slime', 'rat', 'bat', 'newt'] as MonsterId[];
const itemIds = ['ore', 'fang', 'moss', 'bone'] as ItemId[];
const seeds = Array.from({ length: 10 }, (_, index) => `seed-${index}`);

function seedFlags(flags: Partial<GlobalEffectSums>): void {
  seedGamestate((state) => Object.assign(state.globalEffectSums, flags));
}

beforeEach(() => {
  seedContent([
    ...monsterIds.map((id) => ensureMonster({ id, name: id })),
    ...itemIds.map((id) => ensureItem({ id, name: id })),
    ...[
      GOLD_COIN_NAME,
      CRIMSON_LUCRE_NAME,
      TRADER_TOKEN_NAME,
      MEMORY_FLUX_NAME,
      REFORGE_REAGENT_NAME,
    ].map((name) => ensureItem({ id: name as ItemId, name })),
    ensureEncounter({
      id: 'field' as EncounterId,
      name: 'field',
      levelRange: { min: 2, max: 2 },
      fights: [{ monsters: monsterIds.map((monsterId) => ({ monsterId })) }],
      completionRewards: itemIds.map((itemId) =>
        ensureDroppedReward({ itemId }),
      ),
    }),
  ]);
});

describe('chaosGenerate', () => {
  it('shuffles nothing when no chaos flag is on', () => {
    seedFlags({});

    expect(chaosGenerate('seed')).toEqual(defaultChaosState());
  });

  it('builds only the axes whose flag is on', () => {
    seedFlags({ chaosMonsters: true });
    const tables = seeds.map((seed) => chaosGenerate(seed));

    expect(tables.some((table) => Object.keys(table.monsters).length > 0)).toBe(
      true,
    );
    expect(tables.every((table) => Object.keys(table.items).length === 0)).toBe(
      true,
    );
  });

  it('gives the same tables for the same seed and different ones for another', () => {
    seedFlags({ chaosMonsters: true, chaosDrops: true, chaosKeys: true });
    const first = seeds.map((seed) => chaosGenerate(seed));

    expect(seeds.map((seed) => chaosGenerate(seed))).toEqual(first);
    expect(
      new Set(first.map((tables) => JSON.stringify(tables))).size,
    ).toBeGreaterThan(1);
  });

  // These monsters carry no drops, so shuffling them can't move a drop's level.
  it('draws drops from their own stream whether or not monsters shuffle', () => {
    seedFlags({ chaosDrops: true });
    const alone = seeds.map((seed) => chaosGenerate(seed).items);
    seedFlags({ chaosDrops: true, chaosMonsters: true });
    const together = seeds.map((seed) => chaosGenerate(seed).items);

    expect(alone.some((items) => Object.keys(items).length > 0)).toBe(true);
    expect(together).toEqual(alone);
  });
});
