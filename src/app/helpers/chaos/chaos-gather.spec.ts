import {
  chaosGatherDevelopable,
  chaosGatherTable,
} from '@helpers/chaos/chaos-gather';
import { chaosGatherResolve } from '@helpers/chaos/chaos-gather-run';
import { chaosGatherUnits } from '@helpers/chaos/chaos-gather-units';
import { ensureGathering } from '@helpers/content/ensure-gathernode';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import { ensureCollectible, ensureItem } from '@helpers/content/ensure-item';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { ensureRecipe } from '@helpers/content/ensure-recipe';
import { rngSeeded } from '@helpers/rng';
import type {
  ChaosGatherTable,
  CollectibleId,
  GatheringContent,
  GatheringId,
  IsContentItem,
  ItemId,
  MonsterId,
  RecipeId,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedWorldNodes } from '@/testing/world';

const seeds = Array.from({ length: 40 }, (_, index) => `seed-${index}`);

function node(
  name: string,
  tiers: string[][],
  costs: string[] = [],
): Required<GatheringContent> {
  return ensureGathering({
    id: name as GatheringId,
    name,
    levels: costs.map((itemId) => ({
      costs: [{ itemId: itemId as ItemId, required: 1 }],
      developTime: 1,
    })),
    gatherResults: tiers.flatMap((items, tier) =>
      items.map((itemId) => ({
        chance: 1,
        levelRequirement: tier,
        items: [{ itemId: itemId as ItemId, quantity: 1 }],
        tradeskillIds: [],
      })),
    ),
  });
}

// Fields pays for its first level in wood, which is only gathered at tier 1.
// Stick yields at every Woods level, so it must stay at the top of wherever it goes.
const woods = node(
  'Woods',
  [['stick'], ['stick', 'wood'], ['stick', 'hide']],
  ['stick', 'stick'],
);
// Fields develops one level further than Woods, so a group from Woods that lands here would stop short of the top.
const fields = node(
  'Fields',
  [['flax'], ['seed'], ['bloom'], ['husk']],
  ['wood', 'flax', 'flax'],
);
const mines = node('Mines', [['ore', 'coal'], ['gem']], ['ore']);
const bog = node('Bog', [['reed'], ['moss']], ['reed']);
const all = [woods, fields, mines, bog];

function itemsAt(table: ChaosGatherTable, gathering: GatheringContent) {
  return chaosGatherResolve(table, gathering).map((result) => [
    result.items[0].itemId,
    result.levelRequirement,
  ]);
}

const itemIds = [
  'stick',
  'wood',
  'hide',
  'flax',
  'seed',
  'bloom',
  'husk',
  'ore',
  'coal',
  'gem',
  'reed',
  'moss',
];

function seedGather(extra: IsContentItem[] = [], gatherings = all): void {
  seedContent([
    ...itemIds.map((id) => ensureItem({ id: id as ItemId, name: id })),
    ...gatherings,
    ...extra,
  ]);
}

beforeEach(() => {
  seedGather();
  seedWorldNodes([
    { name: 'Woods', type: 'GatherNode', mapName: 'Vale' },
    { name: 'Fields', type: 'GatherNode', mapName: 'Vale' },
    { name: 'Mines', type: 'GatherNode', mapName: 'Vale' },
    { name: 'Bog', type: 'GatherNode', mapName: 'Mire' },
  ]);
});

describe('chaosGatherTable', () => {
  const tables = () => seeds.map((seed) => chaosGatherTable(rngSeeded(seed)));

  it('deals every result exactly once and keeps it on its own map', () => {
    tables().forEach((table) => {
      const vale = [woods, fields, mines].flatMap((g) => itemsAt(table, g));
      const valeContent = [woods, fields, mines].flatMap((g) => itemsAt({}, g));

      expect(vale).toHaveLength(valeContent.length);
      expect(new Set(vale.map(String))).toEqual(
        new Set(valeContent.map(String)),
      );
      expect(sortBy(itemsAt(table, bog).map(String))).toEqual(
        sortBy(itemsAt({}, bog).map(String)),
      );
    });
  });

  it("deals a map's post-Fel nodes apart from the rest of it", () => {
    const grotto = {
      ...node('Grotto', [['ember'], ['cinder']], ['ember']),
      invisibleUntilCollectibleIdsFound: ['map' as CollectibleId],
    };
    seedGather(
      [
        ...['ember', 'cinder'].map((id) =>
          ensureItem({ id: id as ItemId, name: id }),
        ),
        ensureCollectible({
          id: 'map' as CollectibleId,
          name: 'map',
          postFel: true,
        }),
      ],
      [...all, grotto],
    );
    seedWorldNodes([
      { name: 'Woods', type: 'GatherNode', mapName: 'Vale' },
      { name: 'Fields', type: 'GatherNode', mapName: 'Vale' },
      { name: 'Mines', type: 'GatherNode', mapName: 'Vale' },
      { name: 'Grotto', type: 'GatherNode', mapName: 'Vale' },
      { name: 'Bog', type: 'GatherNode', mapName: 'Mire' },
    ]);

    tables().forEach((table) => {
      expect(sortBy(itemsAt(table, grotto).map(String))).toEqual(
        sortBy(itemsAt({}, grotto).map(String)),
      );
    });
  });

  it('leaves every node something at each level it can develop to', () => {
    tables().forEach((table) =>
      all.forEach((gathering) => {
        const tiers = new Set(
          itemsAt(table, gathering).map(([, tier]) => tier),
        );
        expect(tiers.size).toBe(gathering.levels.length + 1);
      }),
    );
  });

  it('moves results between nodes on some seeds', () => {
    const moved = tables().filter((table) =>
      itemsAt(table, woods).some(
        ([itemId]) =>
          itemId !== 'stick' && itemId !== 'wood' && itemId !== 'hide',
      ),
    );
    expect(moved.length).toBeGreaterThan(0);
  });

  it("keeps all of a node's rows for one material together", () => {
    tables().forEach((table) => {
      const holders = all.filter((gathering) =>
        itemsAt(table, gathering).some(([itemId]) => itemId === 'stick'),
      );
      expect(holders).toHaveLength(1);
    });
  });

  it("keeps a material that never ran out at home yielding at its new node's top level", () => {
    tables().forEach((table) => {
      const holder = all.find((gathering) =>
        itemsAt(table, gathering).some(([itemId]) => itemId === 'stick'),
      );
      expect(itemsAt(table, holder as GatheringContent)).toContainEqual([
        'stick',
        holder?.levels.length,
      ]);
    });
  });

  it('never makes a node need what only its own later levels give', () => {
    tables().forEach((table) =>
      expect(itemsAt(table, fields)).not.toContainEqual(['wood', 1]),
    );
  });
});

describe('chaosGatherDevelopable', () => {
  const woodOnFields: ChaosGatherTable = {
    [woods.id]: [
      { gatheringId: woods.id, index: 0 },
      { gatheringId: woods.id, index: 1 },
      { gatheringId: fields.id, index: 1 },
      { gatheringId: woods.id, index: 3 },
      { gatheringId: woods.id, index: 4 },
    ],
    [fields.id]: [
      { gatheringId: fields.id, index: 0 },
      { gatheringId: woods.id, index: 2 },
      { gatheringId: fields.id, index: 2 },
    ],
  };

  it('accepts the unshuffled game', () => {
    expect(chaosGatherDevelopable({})).toBe(true);
  });

  it('rejects a deal where a node can only pay for its level from that level', () => {
    expect(chaosGatherDevelopable(woodOnFields)).toBe(false);
  });

  it('treats a material a monster also drops as always on hand', () => {
    seedGather([
      ensureMonster({
        id: 'stump' as MonsterId,
        name: 'stump',
        drops: [ensureDroppedReward({ itemId: 'wood' as ItemId })],
      }),
    ]);

    expect(chaosGatherDevelopable(woodOnFields)).toBe(true);
  });

  it('stops counting a monster drop once the drop shuffle hands it out somewhere else', () => {
    seedGather([
      ensureItem({ id: 'bark' as ItemId, name: 'bark' }),
      ensureMonster({
        id: 'stump' as MonsterId,
        name: 'stump',
        drops: [ensureDroppedReward({ itemId: 'wood' as ItemId })],
      }),
    ]);
    const items = {
      ['wood' as ItemId]: 'bark' as ItemId,
      ['bark' as ItemId]: 'wood' as ItemId,
    };

    expect(chaosGatherDevelopable(woodOnFields, items)).toBe(false);
  });

  it('only counts a crafted cost once its recipe inputs can be gathered', () => {
    const plankFields = node(
      'Fields',
      [['flax'], ['seed'], ['bloom']],
      ['plank', 'flax'],
    );
    seedGather(
      [
        ensureItem({ id: 'plank' as ItemId, name: 'plank' }),
        ensureRecipe({
          id: 'saw' as RecipeId,
          name: 'saw',
          result: { itemId: 'plank' as ItemId },
          requirements: [{ itemId: 'wood' as ItemId, quantity: 1 }],
        }),
      ],
      [woods, plankFields, mines, bog],
    );

    expect(chaosGatherDevelopable({})).toBe(true);
    expect(chaosGatherDevelopable(woodOnFields)).toBe(false);
  });
});

describe('chaosGatherUnits', () => {
  it.each([
    [
      'counts a material on every level through the top as permanent',
      [['ore'], ['ore'], ['ore']],
      true,
    ],
    [
      'counts a material that starts late but reaches the top as permanent',
      [['flax'], ['ore'], ['ore']],
      true,
    ],
    [
      'does not count a material with a level gap as permanent',
      [['ore'], ['flax'], ['ore']],
      false,
    ],
    [
      'does not count a material that stops before the top as permanent',
      [['ore'], ['ore'], ['flax']],
      false,
    ],
  ])('%s', (_title, tiers, expected) => {
    const units = chaosGatherUnits([node('Pit', tiers, ['flax', 'flax'])]);

    expect(
      units.find((unit) => unit.items.includes('ore' as ItemId))?.permanent,
    ).toBe(expected);
  });
});
