import { chaosDropTables } from '@helpers/chaos/chaos-drops';
import {
  CRIMSON_LUCRE_NAME,
  GOLD_COIN_NAME,
  MEMORY_FLUX_NAME,
  REFORGE_REAGENT_NAME,
  TRADER_TOKEN_NAME,
} from '@helpers/config';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import {
  ensureCollectible,
  ensureEquipment,
  ensureItem,
} from '@helpers/content/ensure-item';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { rngSeeded } from '@helpers/rng';
import type {
  ChaosTable,
  CollectibleId,
  EncounterId,
  EquipmentId,
  ItemId,
  MonsterId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';

const [ore, fang, crown, scale, coin, letter, core] = [
  'ore',
  'fang',
  'crown',
  'scale',
  'coin',
  'letter',
  'core',
] as ItemId[];
const [rat, wyrm] = ['rat', 'wyrm'] as MonsterId[];
const [dagger, knife, blade, gilded] = [
  'dagger',
  'knife',
  'blade',
  'gilded',
] as EquipmentId[];
const seeds = Array.from({ length: 30 }, (_, index) => `seed-${index}`);

function itemRewards(ids: ItemId[]) {
  return ids.map((itemId) => ensureDroppedReward({ itemId }));
}

function gearRewards(ids: EquipmentId[]) {
  return ids.map((equipmentId) => ensureDroppedReward({ equipmentId }));
}

function encounter(
  id: string,
  level: number,
  monsters: MonsterId[],
  rewards: ReturnType<typeof ensureDroppedReward>[],
) {
  return ensureEncounter({
    id: id as EncounterId,
    name: id,
    levelRange: { min: level, max: level },
    fights: [{ monsters: monsters.map((monsterId) => ({ monsterId })) }],
    completionRewards: rewards,
  });
}

function swapsAcrossSeeds(monsters: ChaosTable<MonsterId>) {
  return seeds.flatMap((seed) => {
    const tables = chaosDropTables(monsters, rngSeeded(seed));
    return [
      ...Object.entries(tables.items),
      ...Object.entries(tables.equipment),
    ];
  });
}

function baseContent() {
  return [
    ...[ore, fang, crown, scale, core].map((id) =>
      ensureItem({ id, name: id }),
    ),
    ensureItem({ id: coin, name: GOLD_COIN_NAME }),
    ...[
      CRIMSON_LUCRE_NAME,
      TRADER_TOKEN_NAME,
      MEMORY_FLUX_NAME,
      REFORGE_REAGENT_NAME,
    ].map((name) => ensureItem({ id: name as ItemId, name })),
    ensureItem({ id: letter, name: letter, keyItem: true }),
    ensureEquipment({
      id: dagger,
      name: dagger,
      type: 'Dagger',
      levelRequirement: 1,
    }),
    ensureEquipment({
      id: knife,
      name: knife,
      type: 'Dagger',
      levelRequirement: 3,
    }),
    ensureEquipment({
      id: blade,
      name: blade,
      type: 'Dagger',
      levelRequirement: 40,
    }),
    ensureEquipment({
      id: gilded,
      name: gilded,
      type: 'Dagger',
      rarity: 'Mystical',
      levelRequirement: 2,
    }),
    ensureMonster({
      id: rat,
      name: rat,
      drops: [
        ...itemRewards([fang]),
        ensureDroppedReward({ itemId: core, minLevel: 41 }),
      ],
    }),
    ensureMonster({ id: wyrm, name: wyrm, drops: itemRewards([scale]) }),
    encounter(
      'field',
      2,
      [rat],
      [
        ...itemRewards([ore, coin, letter]),
        ...gearRewards([dagger, knife, gilded]),
      ],
    ),
    encounter(
      'peak',
      44,
      [wyrm],
      [...itemRewards([crown]), ...gearRewards([blade])],
    ),
  ];
}

beforeEach(() => seedContent(baseContent()));

describe('chaosDropTables', () => {
  it('swaps items and gear only within their level band', () => {
    const swaps = swapsAcrossSeeds({});

    expect(swaps).toContainEqual([ore, fang]);
    expect(swaps).toContainEqual([dagger, knife]);
    expect(swaps).not.toContainEqual([ore, crown]);
    expect(swaps).not.toContainEqual([dagger, blade]);
  });

  it('bands a drop row by its own minimum level when that is higher', () => {
    const swaps = swapsAcrossSeeds({});

    expect(swaps).toContainEqual([core, crown]);
    expect(swaps).not.toContainEqual([core, ore]);
  });

  it('never swaps gear across rarities', () => {
    const shuffled = new Set(swapsAcrossSeeds({}).flat());

    expect(shuffled.has(gilded)).toBe(false);
  });

  it('swaps post-Fel drops only among themselves', () => {
    const [ash, ember, dust, horn] = [
      'ash',
      'ember',
      'dust',
      'horn',
    ] as ItemId[];
    const [brand, sear] = ['brand', 'sear'] as EquipmentId[];
    const imp = 'imp' as MonsterId;
    const map = ensureCollectible({
      id: 'map' as CollectibleId,
      name: 'map',
      postFel: true,
    });
    seedContent([
      ...baseContent(),
      map,
      ...[ash, ember].map((id) => ensureItem({ id, name: id, postFel: true })),
      ...[dust, horn].map((id) => ensureItem({ id, name: id })),
      ...[brand, sear].map((id) =>
        ensureEquipment({
          id,
          name: id,
          type: 'Dagger',
          levelRequirement: 1,
          postFel: true,
        }),
      ),
      ensureMonster({
        id: imp,
        name: imp,
        postFel: true,
        drops: itemRewards([horn]),
      }),
      {
        ...encounter(
          'ruin',
          2,
          [imp],
          [...itemRewards([ash, ember, dust]), ...gearRewards([brand, sear])],
        ),
        invisibleUntilCollectibleIdsFound: [map.id],
      },
    ]);
    const swaps = swapsAcrossSeeds({});
    const postFel: string[] = [ash, ember, brand, sear];

    expect(swaps).toContainEqual([ash, ember]);
    expect(swaps).toContainEqual([brand, sear]);
    expect(
      swaps.some(
        ([from, to]) => postFel.includes(from) !== postFel.includes(to ?? ''),
      ),
    ).toBe(false);
    expect(new Set(swaps.flat()).has(dust)).toBe(false);
    expect(new Set(swaps.flat()).has(horn)).toBe(false);
  });

  it('leaves currencies and key items where they are', () => {
    const shuffled = new Set(swapsAcrossSeeds({}).flat());

    expect(shuffled.has(coin)).toBe(false);
    expect(shuffled.has(letter)).toBe(false);
  });

  it("bands a monster's drops by where the monster now fights", () => {
    const swaps = swapsAcrossSeeds({ [rat]: wyrm, [wyrm]: rat });

    expect(swaps).toContainEqual([fang, crown]);
    expect(swaps).toContainEqual([scale, ore]);
  });
});
