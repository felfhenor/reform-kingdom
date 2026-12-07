import {
  TOWN_FIRST_VISIT_COMPLETED_CRAFT_COUNT,
  TOWN_FIRST_VISIT_CRAFT_COUNT,
} from '@helpers/config';
import { ensureEquipment, ensureItem } from '@helpers/content/ensure-item';
import { ensureRecipe } from '@helpers/content/ensure-recipe';
import { ensureTown } from '@helpers/content/ensure-town';
import { updateGamestate, worldTownsState } from '@helpers/state-game';
import {
  townCompleteInitialCrafts,
  townQueueInitialCrafts,
} from '@helpers/town/crafting/town-craft-queue';
import { townMarkVisited } from '@helpers/town/town-visit';
import type {
  EquipmentId,
  IsContentItem,
  ItemId,
  RecipeId,
  TownContent,
  TownId,
  TradeskillId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { buildTownNodeState } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';

const townId = 'larsia' as TownId;
const tradeskillId = 'jewelcrafting' as TradeskillId;
const oreId = 'ore' as ItemId;
const gemId = 'gem' as ItemId;
const ringId = 'ring' as EquipmentId;
const queueCap = 12;
const shopCap = 10;

// Real state + eligibility helpers: each pick must see the previous pick's deductions through the draft.
describe('initial town crafts (unmocked)', () => {
  let town: TownContent;
  let baseContent: IsContentItem[];

  beforeEach(() => {
    town = ensureTown({
      id: townId,
      crafting: {
        maxQueueSize: [{ tier: 0, value: queueCap }],
      },
      traders: {
        sellItemCount: [{ tier: 0, value: shopCap }],
      },
    });
    const recipe = ensureRecipe({
      id: 'recipe-gem' as RecipeId,
      tradeskillId,
      requirements: [{ itemId: oreId, quantity: 20 }],
      result: { itemId: gemId, quantity: 1 },
    });
    const ringRecipe = ensureRecipe({
      id: 'recipe-ring' as RecipeId,
      tradeskillId,
      requirements: [{ itemId: oreId, quantity: 20 }],
      result: { equipmentId: ringId },
    });
    baseContent = [
      ensureItem({ id: oreId }),
      ensureItem({ id: gemId }),
      ensureEquipment({ id: ringId }),
      recipe,
      ringRecipe,
      town,
    ];
    seedContent(baseContent);
    seedGamestate(
      (state) =>
        (state.world.towns[townId] = buildTownNodeState({
          materials: { [oreId]: 30 },
          tradeskills: { [tradeskillId]: { level: 1 } },
        })),
    );
  });

  it('only queues what the materials cover', async () => {
    await updateGamestate((state) => {
      townQueueInitialCrafts(state, town, 4);
      return state;
    });

    expect(worldTownsState()[townId].craftQueue).toHaveLength(1);
    expect(worldTownsState()[townId].materials[oreId]).toBe(10);
  });

  it('completes only equipment, as far as the materials cover', async () => {
    await updateGamestate((state) => {
      townCompleteInitialCrafts(state, town, 4);
      return state;
    });

    const result = worldTownsState()[townId];
    expect(
      result.stock.map((entry) => entry.equipmentItem.equipmentId),
    ).toEqual([ringId]);
    expect(result.materials).toEqual({ [oreId]: 10 });
    expect(result.craftQueue).toEqual([]);
  });

  it('opens a first visit with stock and a queue, completing crafts before queueing', () => {
    inTick(() => townMarkVisited(townId));
    const scarce = worldTownsState()[townId];
    expect(scarce.stock).toHaveLength(1);
    expect(scarce.craftQueue).toEqual([]);

    // Enough distinct gear that the per-recipe duplicate cap never binds.
    const moreGear = ['amulet', 'crown', 'bangle', 'brooch'].flatMap((id) => [
      ensureEquipment({ id: id as EquipmentId, name: id }),
      ensureRecipe({
        id: `recipe-${id}` as RecipeId,
        name: `recipe-${id}`,
        tradeskillId,
        requirements: [{ itemId: oreId, quantity: 20 }],
        result: { equipmentId: id as EquipmentId },
      }),
    ]);
    seedContent([...baseContent, ...moreGear]);
    seedGamestate(
      (state) =>
        (state.world.towns[townId] = buildTownNodeState({
          materials: { [oreId]: 10_000 },
          tradeskills: { [tradeskillId]: { level: 1 } },
        })),
    );
    inTick(() => townMarkVisited(townId));
    const plenty = worldTownsState()[townId];
    expect(plenty.stock).toHaveLength(
      Math.min(TOWN_FIRST_VISIT_COMPLETED_CRAFT_COUNT, shopCap),
    );
    expect(plenty.craftQueue).toHaveLength(
      Math.min(TOWN_FIRST_VISIT_CRAFT_COUNT, queueCap),
    );
  });
});
