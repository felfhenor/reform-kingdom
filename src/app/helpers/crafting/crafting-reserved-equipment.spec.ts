import { ARMORY_CAP } from '@helpers/config';
import { ensureGlobalEffect } from '@helpers/content/ensure-globaleffect';
import { ensureRecipe } from '@helpers/content/ensure-recipe';
import {
  backfillReservedEquipment,
  consumeRequirement,
  refundQueueEntry,
  reservedEquipmentIdsFor,
  splitReservedEquipment,
} from '@helpers/crafting/crafting-reserved-equipment';
import { defaultGameState } from '@helpers/defaults';
import { syncArmoryGlobalEffects } from '@helpers/kingdom/armory-global-effects';
import type {
  AffixId,
  CraftQueueEntry,
  CraftQueueEntryId,
  EquipmentId,
  EquipmentItemId,
  GameState,
  GlobalEffectId,
  ItemId,
  RecipeId,
  TradeskillId,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import { buildCraftQueueEntry, buildEquipmentItem } from '@/testing/builders';
import { seedContent } from '@/testing/content';

const infusedDagger = buildEquipmentItem('dagger' as EquipmentId, {
  id: 'dagger-1' as EquipmentItemId,
  infusedItemIds: ['ember' as ItemId],
  affixIds: ['sharp' as AffixId],
});
const plainDagger = buildEquipmentItem('dagger' as EquipmentId, {
  id: 'dagger-2' as EquipmentItemId,
});
const sword = buildEquipmentItem('sword' as EquipmentId, {
  id: 'sword-1' as EquipmentItemId,
});

const upgradeRecipe = ensureRecipe({
  id: 'recipe-1' as RecipeId,
  name: 'Weapon: Steel Dagger',
  result: { equipmentId: 'steel-dagger' as EquipmentId },
  requirements: [
    { equipmentId: 'dagger' as EquipmentId },
    { itemId: 'ore' as ItemId, quantity: 2 },
  ],
  tradeskillId: 'blacksmithing-id' as TradeskillId,
});

const overburdened = ensureGlobalEffect({
  id: 'overburdened' as GlobalEffectId,
  name: 'Overburdened',
});

function buildQueueEntry(
  overrides: Partial<CraftQueueEntry> = {},
): CraftQueueEntry {
  return buildCraftQueueEntry({
    id: 'queue-entry-1' as CraftQueueEntryId,
    recipeId: 'recipe-1' as RecipeId,
    ...overrides,
  });
}

function buildState(armory: GameState['armory'] = []): GameState {
  const state = defaultGameState();
  state.armory = armory;
  return state;
}

function activeEffectIds(state: GameState): GlobalEffectId[] {
  return state.globalEffects.map((effect) => effect.id);
}

describe('consumeRequirement', () => {
  it('clears the Overburdened warning once consumed gear drops it below the cap', () => {
    seedContent([overburdened]);
    const state = buildState(
      Array.from({ length: ARMORY_CAP }, () =>
        buildEquipmentItem(plainDagger.equipmentId),
      ),
    );
    syncArmoryGlobalEffects(state);
    expect(activeEffectIds(state)).toEqual([overburdened.id]);

    consumeRequirement(state, { equipmentId: plainDagger.equipmentId }, 1);

    expect(activeEffectIds(state)).toEqual([]);
  });
});

describe('refundQueueEntry', () => {
  it('shows the armory warning once returned gear fills it to the cap', () => {
    seedContent([overburdened]);
    const state = buildState(
      Array.from({ length: ARMORY_CAP - 1 }, () =>
        buildEquipmentItem(sword.equipmentId),
      ),
    );

    refundQueueEntry(
      state,
      buildQueueEntry({ reservedEquipment: [plainDagger] }),
    );

    expect(activeEffectIds(state)).toEqual([overburdened.id]);
  });

  it('returns the reserved instances untouched plus unspent materials', () => {
    const state = buildState([sword]);

    refundQueueEntry(
      state,
      buildQueueEntry({
        quantityTotal: 3,
        quantityCompleted: 1,
        reservedEquipment: [infusedDagger, plainDagger],
      }),
      upgradeRecipe,
    );

    expect(state.armory).toEqual([sword, infusedDagger, plainDagger]);
    expect(state.materials['ore' as ItemId]?.quantity).toBe(4);
  });

  it('never mints gear beyond what the entry actually holds', () => {
    const state = buildState();

    refundQueueEntry(
      state,
      buildQueueEntry({ quantityTotal: 2, reservedEquipment: [plainDagger] }),
      upgradeRecipe,
    );

    expect(state.armory).toEqual([plainDagger]);
  });

  it('still returns reserved gear when the recipe no longer exists', () => {
    const state = buildState();

    refundQueueEntry(
      state,
      buildQueueEntry({ reservedEquipment: [infusedDagger] }),
    );

    expect(state.armory).toEqual([infusedDagger]);
  });
});

describe('splitReservedEquipment', () => {
  it('takes the first matching instance per id and keeps the rest in order', () => {
    expect(
      splitReservedEquipment([infusedDagger, sword, plainDagger], [
        'dagger',
        'dagger',
        'dagger',
      ] as EquipmentId[]),
    ).toEqual({ taken: [infusedDagger, plainDagger], rest: [sword] });
  });
});

describe('reservedEquipmentIdsFor', () => {
  it('lists one id per consumed instance, repeating duplicate requirements', () => {
    const recipe = {
      ...upgradeRecipe,
      requirements: [
        ...upgradeRecipe.requirements,
        { equipmentId: 'dagger' as EquipmentId },
      ],
    };

    expect(reservedEquipmentIdsFor(recipe, 2)).toEqual([
      'dagger',
      'dagger',
      'dagger',
      'dagger',
    ]);
  });
});

describe('backfillReservedEquipment', () => {
  it('mints stand-ins for the unfinished units of a pre-reservation entry', () => {
    const legacy = {
      ...buildQueueEntry({ quantityTotal: 3, quantityCompleted: 1 }),
      reservedEquipment: undefined,
    } as unknown as CraftQueueEntry;

    const result = backfillReservedEquipment(legacy, upgradeRecipe);

    expect(result.map((item) => item.equipmentId)).toEqual([
      'dagger',
      'dagger',
    ]);
  });
});
