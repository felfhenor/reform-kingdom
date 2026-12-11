import { contentSourcesForRun } from '@helpers/chaos/chaos-sources';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import {
  ensureGathering,
  ensureGatherResult,
} from '@helpers/content/ensure-gathernode';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import { ensureItem } from '@helpers/content/ensure-item';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { ensureRecipe } from '@helpers/content/ensure-recipe';
import { baseContentSources } from '@helpers/item/content-sources';
import type {
  EncounterId,
  GatheringId,
  ItemId,
  MonsterId,
  RecipeId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

const [ore, wood, stick] = ['ore', 'wood', 'stick'] as ItemId[];
const [woods, fields] = ['Woods', 'Fields'] as GatheringId[];

function sourceNames(itemId: ItemId): string[] {
  return contentSourcesForRun({ itemId }).map((source) =>
    'name' in source ? source.name : source.type,
  );
}

beforeEach(() => {
  seedContent([
    ...[ore, wood, stick].map((id) => ensureItem({ id, name: id })),
    ensureEncounter({
      id: 'Field' as EncounterId,
      name: 'Field',
      completionRewards: [ensureDroppedReward({ itemId: ore })],
    }),
    ensureMonster({
      id: 'wolf' as MonsterId,
      name: 'wolf',
      drops: [ensureDroppedReward({ itemId: wood })],
    }),
    ensureRecipe({
      id: 'smelt' as RecipeId,
      name: 'smelt',
      result: { itemId: ore },
    }),
    ensureGathering({
      id: woods,
      name: woods,
      gatherResults: [
        ensureGatherResult({ items: [{ itemId: stick, quantity: 1 }] }),
      ],
    }),
    ensureGathering({ id: fields, name: fields }),
  ]);
  seedGamestate((state) => {
    state.chaos.items = { [ore]: wood, [wood]: ore };
    state.chaos.gathering = {
      [woods]: [],
      [fields]: [{ gatheringId: woods, index: 0 }],
    };
  });
});

describe('contentSourcesForRun', () => {
  it.each([
    [
      'points a swapped drop at the fight that now hands it out',
      wood,
      ['Field'],
    ],
    [
      'keeps crafting where content puts it while the drop moves to the monster',
      ore,
      ['wolf', 'crafting'],
    ],
    ['points a gather result at the node it was dealt to', stick, ['Fields']],
  ])('%s', (_title, itemId, expected) => {
    expect(sourceNames(itemId)).toEqual(expected);
  });

  it('gives the content sources when nothing is shuffled', () => {
    seedGamestate();

    expect(contentSourcesForRun({ itemId: ore })).toEqual(
      baseContentSources({ itemId: ore }),
    );
  });
});
