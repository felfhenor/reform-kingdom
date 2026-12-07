import { ensureRecipe } from '@helpers/content/ensure-recipe';
import { ensureTown } from '@helpers/content/ensure-town';
import { defaultGameState } from '@helpers/defaults';
import {
  resetTownSpecialtyPriority,
  townSpecialtyPriority,
  townSpecialtyPriorityProcessTick,
} from '@helpers/town/crafting/town-craft-priority-state';
import type {
  EquipmentId,
  ItemId,
  RecipeContent,
  RecipeId,
  TownContent,
  TownId,
  TownNodeState,
  TownSpecialtyPriorityEntry,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import {
  buildTownCraftQueueEntry,
  buildTownNodeState,
  buildTownStockEntry,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';

const townId = 'larsia' as TownId;
const gemId = 'gem' as ItemId;
const dustId = 'dust' as ItemId;
const ringId = 'larsian-ring' as EquipmentId;

const ringRecipe = ensureRecipe({
  id: 'ring-recipe' as RecipeId,
  requirements: [{ itemId: gemId, quantity: 2 }],
  result: { equipmentId: ringId },
});
const dustRecipe = ensureRecipe({
  id: 'dust-recipe' as RecipeId,
  requirements: [{ itemId: gemId, quantity: 2 }],
  result: { itemId: dustId, quantity: 1 },
});

function seedTown(
  specialty: RecipeContent,
  crafting: Partial<TownContent['crafting']> = {},
): void {
  seedContent([
    ensureTown({
      id: townId,
      crafting: {
        uniqueRecipeIds: [specialty.id],
        ...crafting,
      },
      materialThresholds: [{ itemId: dustId, maxQuantity: 10 }],
    }),
    ringRecipe,
    dustRecipe,
  ]);
}

function seedTownState(overrides: Partial<TownNodeState> = {}): void {
  seedGamestate((state) => {
    state.world.towns[townId] = buildTownNodeState(overrides);
  });
}

function priorityAfterTick(): TownSpecialtyPriorityEntry[] {
  inTick(townSpecialtyPriorityProcessTick);
  return townSpecialtyPriority(townId);
}

function ringFailure(failureCount: number) {
  return {
    recipeId: ringRecipe.id,
    failureCount,
  };
}

describe('resetTownSpecialtyPriority', () => {
  it('removes only the given recipe', () => {
    const state = defaultGameState();
    state.world.towns[townId] = buildTownNodeState({
      specialtyPriority: [
        ringFailure(3),
        { recipeId: dustRecipe.id, failureCount: 1 },
      ],
    });

    resetTownSpecialtyPriority(state, townId, ringRecipe.id);

    expect(state.world.towns[townId].specialtyPriority).toEqual([
      { recipeId: dustRecipe.id, failureCount: 1 },
    ]);
  });

  it('leaves the list untouched when the recipe has no entry', () => {
    const state = defaultGameState();
    const priority = [{ recipeId: dustRecipe.id, failureCount: 1 }];
    state.world.towns[townId] = buildTownNodeState({
      specialtyPriority: priority,
    });

    resetTownSpecialtyPriority(state, townId, ringRecipe.id);

    expect(state.world.towns[townId].specialtyPriority).toBe(priority);
  });
});

describe('townSpecialtyPriorityProcessTick', () => {
  it('records a failure for a specialty the town cannot craft, bumping an existing entry', () => {
    seedTown(ringRecipe);
    seedTownState();

    expect(priorityAfterTick()).toEqual([ringFailure(1)]);

    seedTownState({ specialtyPriority: [ringFailure(2)] });
    expect(priorityAfterTick()).toEqual([ringFailure(3)]);
  });

  it.each([
    [
      'does not count a specialty the town can craft but has not picked yet',
      { specialty: ringRecipe, crafting: {}, materials: { [gemId]: 2 } },
    ],
    [
      'does not count a specialty whose output is capped, since more gathering cannot fix that',
      { specialty: dustRecipe, crafting: {}, materials: { [dustId]: 10 } },
    ],
    [
      'does not count a specialty the town also bans',
      {
        specialty: ringRecipe,
        crafting: { bannedRecipeIds: [ringRecipe.id] },
        materials: {},
      },
    ],
  ])('%s', (_title, { specialty, crafting, materials }) => {
    seedTown(specialty, crafting);
    seedTownState({ materials });

    expect(priorityAfterTick()).toEqual([]);
  });

  it('does not count a specialty that is already queued or in stock', () => {
    seedTown(ringRecipe);

    seedTownState({
      craftQueue: [buildTownCraftQueueEntry({ recipeId: ringRecipe.id })],
    });
    expect(priorityAfterTick()).toEqual([]);

    seedTownState({
      stock: [buildTownStockEntry(ringId)],
    });
    expect(priorityAfterTick()).toEqual([]);

    seedTownState({
      stock: [buildTownStockEntry('axe' as EquipmentId)],
    });
    expect(priorityAfterTick()).toEqual([ringFailure(1)]);
  });

  it('ignores a specialty id whose recipe no longer exists', () => {
    seedTown(ringRecipe, {
      uniqueRecipeIds: ['gone' as RecipeId, ringRecipe.id],
    });
    seedTownState();

    expect(priorityAfterTick()).toEqual([ringFailure(1)]);
  });
});
