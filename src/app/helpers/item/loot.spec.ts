import type * as RngHelper from '@helpers/rng';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/rng', async (importOriginal) => {
  const actual = await importOriginal<typeof RngHelper>();
  return { ...actual, rngNumberRange: vi.fn(actual.rngNumberRange) };
});

import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import { ensureRecipe } from '@helpers/content/ensure-recipe';
import { ensureTown } from '@helpers/content/ensure-town';
import { defaultGameState, defaultTradeskillBuilding } from '@helpers/defaults';
import {
  applyResolvedDropToState,
  combatDropChanceBonus,
  isClearProofReward,
  rewardDisplayOrder,
  rollDroppedRewards,
} from '@helpers/item/loot';
import { armoryOverflowCap } from '@helpers/kingdom/armory';
import { rngNumberRange } from '@helpers/rng';
import { defaultWorkerState } from '@helpers/worker/worker-progression';
import type {
  CollectibleId,
  DroppedItemReward,
  EquipmentId,
  ItemId,
  RecipeId,
  TownId,
  TradeskillId,
  WorkerId,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

import { buildEquipmentItem } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { abilityJobContent, buildAbilityHero } from '@/testing/job-ability';

const goldCoinId = 'gold-coin' as ItemId;
const cloakId = 'cloak' as EquipmentId;
const swampClamId = 'swamp-clam' as CollectibleId;
const cloakRecipeId = 'cloak-recipe' as RecipeId;
const weaverNellId = 'weaver-nell' as WorkerId;
const artificing = 'artificing' as TradeskillId;

function gold(overrides: Omit<Partial<DroppedItemReward>, 'kind'> = {}) {
  return ensureDroppedReward({
    itemId: goldCoinId,
    min: 3,
    max: 10,
    chance: 100,
    ...overrides,
  });
}
const guaranteed = {
  equipment: ensureDroppedReward({ equipmentId: cloakId, chance: 100 }),
  collectible: ensureDroppedReward({ collectibleId: swampClamId, chance: 100 }),
  recipe: ensureDroppedReward({ recipeId: cloakRecipeId, chance: 100 }),
  worker: ensureDroppedReward({ workerId: weaverNellId, chance: 100 }),
};

// Every roll lands on the bottom or top of its range.
function forceRolls(edge: 'lowest' | 'highest'): void {
  vi.mocked(rngNumberRange).mockImplementation((min, max) =>
    edge === 'lowest' ? min : max,
  );
}

beforeEach(() => {
  vi.mocked(rngNumberRange).mockRestore();
});

describe('rollDroppedRewards', () => {
  it('drops a guaranteed reward even on the highest roll, and a 0% one never', () => {
    for (const edge of ['lowest', 'highest'] as const) {
      forceRolls(edge);

      expect(
        rollDroppedRewards(
          [
            ...Object.values(guaranteed),
            gold({ chance: 0 }),
            ensureDroppedReward({ equipmentId: cloakId, chance: 0 }),
          ],
          1,
        ),
      ).toEqual([
        { equipmentId: cloakId, kind: 'Equipment' },
        { collectibleId: swampClamId, kind: 'Collectible' },
        { recipeId: cloakRecipeId, kind: 'Recipe' },
        { workerId: weaverNellId, kind: 'Worker' },
      ]);
    }
  });

  it('rolls an item quantity across its whole range, both ends included', () => {
    forceRolls('lowest');
    expect(rollDroppedRewards([gold()], 1)).toEqual([
      { itemId: goldCoinId, quantity: 3, kind: 'Item' },
    ]);

    forceRolls('highest');
    expect(rollDroppedRewards([gold()], 1)).toEqual([
      { itemId: goldCoinId, quantity: 10, kind: 'Item' },
    ]);
  });

  it('shifts the item range up by bonusPerLevel per level', () => {
    forceRolls('lowest');

    expect(rollDroppedRewards([gold({ bonusPerLevel: 1 })], 3)).toEqual([
      { itemId: goldCoinId, quantity: 6, kind: 'Item' },
    ]);
  });

  it('drops nothing for an item that rolls a quantity of 0', () => {
    forceRolls('highest');

    expect(rollDroppedRewards([gold({ min: 0, max: 0 })], 1)).toEqual([]);
  });

  it('only rolls rewards within their level bounds', () => {
    forceRolls('highest');
    const bounded = gold({ minLevel: 5, maxLevel: 10 });

    expect(rollDroppedRewards([bounded], 4)).toEqual([]);
    expect(rollDroppedRewards([bounded], 5)).toHaveLength(1);
    expect(rollDroppedRewards([bounded], 10)).toHaveLength(1);
    expect(rollDroppedRewards([bounded], 11)).toEqual([]);
  });

  it("adds the bonus for the drop's own kind before rolling", () => {
    forceRolls('highest');
    const unlikely = ensureDroppedReward({ equipmentId: cloakId, chance: 0 });

    expect(rollDroppedRewards([unlikely], 5, { Equipment: 99 })).toEqual([]);
    expect(rollDroppedRewards([unlikely], 5, { Item: 100 })).toEqual([]);
    expect(rollDroppedRewards([unlikely], 5, { Equipment: 100 })).toEqual([
      { equipmentId: cloakId, kind: 'Equipment' },
    ]);
  });

  it('skips worker drops while workers are disabled', () => {
    seedGamestate((state) => {
      state.globalEffectSums.workersDisabled = true;
    });
    expect(rollDroppedRewards([guaranteed.worker], 1)).toEqual([]);
  });

  it('returns nothing for no rewards', () => {
    expect(rollDroppedRewards([], 1)).toEqual([]);
  });

  describe('recipe drops', () => {
    function seedRecipe(townUnique: boolean, tradeskillLevel = 1): void {
      seedContent([
        ensureRecipe({
          id: cloakRecipeId,
          tradeskillId: artificing,
          minTradeskillLevel: 5,
        }),
        ensureTown({
          id: 'larsia' as TownId,
          crafting: { uniqueRecipeIds: townUnique ? [cloakRecipeId] : [] },
        }),
      ]);
      seedGamestate(
        (state) =>
          (state.tradeskills[artificing] = {
            ...defaultTradeskillBuilding(),
            level: tradeskillLevel,
          }),
      );
    }

    it('drop at or above their tradeskill level', () => {
      seedRecipe(false, 5);
      expect(rollDroppedRewards([guaranteed.recipe], 5)).toHaveLength(1);
    });

    it('still drop below their tradeskill level', () => {
      seedRecipe(false, 1);
      expect(rollDroppedRewards([guaranteed.recipe], 5)).toHaveLength(1);
    });

    it('dont drop when only a town crafts them', () => {
      seedRecipe(true, 5);
      expect(rollDroppedRewards([guaranteed.recipe], 5)).toEqual([]);
    });

    it('dont drop while crafting is disabled', () => {
      seedRecipe(false, 5);
      seedGamestate((state) => {
        state.globalEffectSums.tradeskillsDisabled = true;
      });
      expect(rollDroppedRewards([guaranteed.recipe], 5)).toEqual([]);
    });

    it('still drop when the recipe content is missing', () => {
      seedContent([]);

      expect(rollDroppedRewards([guaranteed.recipe], 5)).toHaveLength(1);
    });
  });
});

describe('combatDropChanceBonus', () => {
  it('applies the cached global sum to every kind', () => {
    seedGamestate(
      (state) => (state.globalEffectSums.combatItemDropRateBoost = 9),
    );

    expect(combatDropChanceBonus()).toEqual({
      Item: 9,
      Equipment: 9,
      Collectible: 9,
      Recipe: 9,
      Worker: 9,
    });
  });

  it('adds Loot Goblin to equipment only and Scavenger to items only', () => {
    seedContent([
      ...abilityJobContent('Explorer', [['EquipmentDropRateBoost', 1, 5]]),
      ...abilityJobContent('Ranger', [['ItemDropRateBoost', 1, 10]]),
    ]);
    seedGamestate((state) => {
      state.globalEffectSums.combatItemDropRateBoost = 9;
      state.world.party = [
        buildAbilityHero('Explorer', 1),
        buildAbilityHero('Ranger', 1),
      ];
    });

    expect(combatDropChanceBonus()).toMatchObject({
      Item: 19,
      Equipment: 14,
      Recipe: 9,
    });
  });
});

describe('rewardDisplayOrder', () => {
  it('orders workers, collectibles, equipment, recipes, then items', () => {
    const { worker, collectible, equipment, recipe } = guaranteed;

    expect(
      sortBy(
        [gold(), equipment, collectible, recipe, worker],
        [rewardDisplayOrder],
      ),
    ).toEqual([worker, collectible, equipment, recipe, gold()]);
  });
});

describe('applyResolvedDropToState', () => {
  it('adds an item drop to stock', () => {
    const state = defaultGameState();

    applyResolvedDropToState(state, {
      kind: 'Item',
      itemId: goldCoinId,
      quantity: 5,
    });

    expect(state.materials[goldCoinId]?.quantity).toBe(5);
  });

  it('adds an equipment drop to the armory, keeping its first discovery date', () => {
    const state = defaultGameState();
    state.discoveredEquipment[cloakId] = { foundAt: 1000 };

    applyResolvedDropToState(state, {
      kind: 'Equipment',
      equipmentId: cloakId,
    });

    expect(state.armory).toEqual([
      expect.objectContaining({ equipmentId: cloakId }),
    ]);
    expect(state.discoveredEquipment[cloakId]).toEqual({ foundAt: 1000 });
  });

  it('marks first-found equipment discovered', () => {
    const state = defaultGameState();

    applyResolvedDropToState(state, {
      kind: 'Equipment',
      equipmentId: cloakId,
    });

    expect(state.discoveredEquipment[cloakId]?.foundAt).toEqual(
      expect.any(Number),
    );
  });

  it('lets equipment drops overflow the armory cap up to the overflow allowance', () => {
    const cap = armoryOverflowCap();
    const withArmory = (count: number) => {
      const state = defaultGameState();
      state.armory = Array.from({ length: count }, () =>
        buildEquipmentItem('shield' as EquipmentId),
      );
      const applied = applyResolvedDropToState(state, {
        kind: 'Equipment',
        equipmentId: cloakId,
      });
      return [state.armory.length, applied];
    };

    expect(withArmory(cap - 1)).toEqual([cap, true]);
    expect(withArmory(cap)).toEqual([cap, false]);
  });

  it('adds a collectible drop to an existing stack, keeping its discovery date', () => {
    const state = defaultGameState();
    state.collectibles[swampClamId] = { quantity: 2, foundAt: 1000 };

    applyResolvedDropToState(state, {
      kind: 'Collectible',
      collectibleId: swampClamId,
    });

    expect(state.collectibles[swampClamId]).toEqual({
      quantity: 3,
      foundAt: 1000,
    });
  });

  it('discovers a recipe drop once, reporting a repeat as not applied', () => {
    const state = defaultGameState();
    const drop = { kind: 'Recipe', recipeId: cloakRecipeId } as const;

    expect(applyResolvedDropToState(state, drop)).toBe(true);
    expect(state.discoveredRecipes[cloakRecipeId]?.foundAt).toEqual(
      expect.any(Number),
    );
    expect(applyResolvedDropToState(state, drop)).toBe(false);
  });

  it('rescues a worker drop once, leaving an already-rescued workers progress alone', () => {
    const state = defaultGameState();

    expect(
      applyResolvedDropToState(state, {
        kind: 'Worker',
        workerId: weaverNellId,
      }),
    ).toBe(true);
    expect(state.discoveredWorkers[weaverNellId]?.foundAt).toEqual(
      expect.any(Number),
    );
    expect(state.workers[weaverNellId]).toEqual(defaultWorkerState());

    const progressed = { ...defaultWorkerState(), level: 7 };
    state.workers[weaverNellId] = progressed;
    expect(
      applyResolvedDropToState(state, {
        kind: 'Worker',
        workerId: weaverNellId,
      }),
    ).toBe(false);
    expect(state.workers[weaverNellId]).toBe(progressed);
  });
});

describe('isClearProofReward', () => {
  it('accepts guaranteed collectibles and workers only', () => {
    expect(isClearProofReward(guaranteed.collectible)).toBe(true);
    expect(isClearProofReward(guaranteed.worker)).toBe(true);
    expect(
      isClearProofReward(
        ensureDroppedReward({ collectibleId: swampClamId, chance: 50 }),
      ),
    ).toBe(false);
    expect(isClearProofReward(guaranteed.equipment)).toBe(false);
    expect(isClearProofReward(gold())).toBe(false);
  });
});
