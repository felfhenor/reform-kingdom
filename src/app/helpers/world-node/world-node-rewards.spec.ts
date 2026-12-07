import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import {
  ensureCollectible,
  ensureEquipment,
  ensureItem,
} from '@helpers/content/ensure-item';
import { ensureRecipe } from '@helpers/content/ensure-recipe';
import { ensureTown } from '@helpers/content/ensure-town';
import { ensureTradeskill } from '@helpers/content/ensure-tradeskill';
import { ensureWorker } from '@helpers/content/ensure-worker';
import { recipeStylizedName } from '@helpers/crafting/recipes';
import { defaultTradeskillBuilding } from '@helpers/defaults';
import {
  rewardContentInfo,
  worldNodeCompletionRewardProgress,
  worldNodeCompletionRewards,
  worldNodeHasObtainableMissingReward,
} from '@helpers/world-node/world-node-rewards';
import type {
  CollectibleId,
  DroppedReward,
  EquipmentId,
  IsContentItem,
  ItemId,
  RecipeId,
  TownId,
  TradeskillId,
  WorkerId,
  WorldNodeEntry,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const nodeName = 'Forest Ruins';

const bone = ensureItem({ id: 'bone' as ItemId, name: 'Bone', sprite: '0001' });
const clam = ensureCollectible({
  id: 'swamp-clam' as CollectibleId,
  name: 'Swamp Clam',
  sprite: '0003',
});
const cloak = ensureEquipment({
  id: 'bone-hewn-cloak' as EquipmentId,
  name: 'Bone-Hewn Cloak',
  sprite: '0002',
});
const tradeskillId = 'tailoring-id' as TradeskillId;
const cloakRecipe = ensureRecipe({
  id: 'equipment-bone-hewn-cloak' as RecipeId,
  name: 'Equipment: Bone-Hewn Cloak',
  tradeskillId,
  minTradeskillLevel: 5,
  result: { equipmentId: cloak.id },
});

function node(): WorldNodeEntry {
  return seedWorldNodes([{ name: nodeName, type: 'ExploreNode' }])[nodeName];
}

function seedEncounterWith(
  completionRewards: DroppedReward[],
  content: IsContentItem[] = [],
): void {
  seedContent([
    ...content,
    ensureEncounter({ name: nodeName, completionRewards }),
  ]);
}

describe('worldNodeCompletionRewards', () => {
  it('excludes Gold Coin and de-dupes rewards by identity', () => {
    const goldCoin = ensureItem({
      id: 'gold-coin' as ItemId,
      name: 'Gold Coin',
    });
    const boneReward = ensureDroppedReward({ itemId: bone.id, chance: 100 });
    const clamReward = ensureDroppedReward({
      collectibleId: clam.id,
      chance: 50,
    });
    seedEncounterWith(
      [
        ensureDroppedReward({ itemId: goldCoin.id, chance: 100 }),
        boneReward,
        ensureDroppedReward({ itemId: bone.id, chance: 50 }),
        clamReward,
      ],
      [goldCoin, bone, clam],
    );

    expect(worldNodeCompletionRewards(node())).toEqual([
      boneReward,
      clamReward,
    ]);
  });

  it('excludes workers and recipes when this run disables them', () => {
    const worker = ensureWorker({ id: 'gob' as WorkerId, name: 'Gob' });
    const boneReward = ensureDroppedReward({ itemId: bone.id, chance: 100 });
    seedEncounterWith(
      [
        ensureDroppedReward({ workerId: worker.id, chance: 100 }),
        ensureDroppedReward({ recipeId: cloakRecipe.id, chance: 25 }),
        boneReward,
      ],
      [worker, cloakRecipe, bone],
    );
    seedGamestate((state) => {
      state.globalEffectSums.workersDisabled = true;
      state.globalEffectSums.tradeskillsDisabled = true;
    });

    expect(worldNodeCompletionRewards(node())).toEqual([boneReward]);
  });
});

describe('worldNodeCompletionRewardProgress', () => {
  it('counts the rewards already discovered', () => {
    seedEncounterWith(
      [
        ensureDroppedReward({ itemId: bone.id, chance: 100 }),
        ensureDroppedReward({ equipmentId: cloak.id, chance: 10 }),
      ],
      [bone, cloak],
    );
    seedGamestate(
      (state) => (state.discoveredMaterials[bone.id] = { foundAt: 1 }),
    );

    expect(worldNodeCompletionRewardProgress(node())).toEqual({
      obtained: 1,
      total: 2,
    });
  });
});

describe('worldNodeHasObtainableMissingReward', () => {
  function withTailoringLevel(level: number, recipeFound = false): void {
    seedGamestate((state) => {
      state.tradeskills[tradeskillId] = {
        ...defaultTradeskillBuilding(),
        level,
      };
      state.collectibles[clam.id] = { quantity: 1, foundAt: 1 };
      if (recipeFound) state.discoveredRecipes[cloakRecipe.id] = { foundAt: 1 };
    });
  }

  beforeEach(() => {
    seedEncounterWith(
      [
        ensureDroppedReward({ recipeId: cloakRecipe.id, chance: 10 }),
        ensureDroppedReward({ collectibleId: clam.id, chance: 10 }),
      ],
      [cloakRecipe, clam],
    );
  });

  it.each([
    [
      'counts a recipe even below its tradeskill level',
      {
        level: cloakRecipe.minTradeskillLevel - 1,
        recipeFound: false,
        missing: true,
      },
    ],
    [
      'is false once every reward is discovered',
      {
        level: cloakRecipe.minTradeskillLevel,
        recipeFound: true,
        missing: false,
      },
    ],
  ])('%s', (_title, { level, recipeFound, missing }) => {
    withTailoringLevel(level, recipeFound);

    expect(worldNodeHasObtainableMissingReward(node())).toBe(missing);
  });

  it('ignores a town-exclusive recipe', () => {
    withTailoringLevel(cloakRecipe.minTradeskillLevel);
    seedEncounterWith(
      [ensureDroppedReward({ recipeId: cloakRecipe.id, chance: 10 })],
      [
        cloakRecipe,
        ensureTown({
          id: 'larsia' as TownId,
          name: 'Larsia',
          crafting: { uniqueRecipeIds: [cloakRecipe.id] },
        }),
      ],
    );

    expect(worldNodeHasObtainableMissingReward(node())).toBe(false);
  });
});

describe('rewardContentInfo', () => {
  it('resolves item, equipment and collectible rewards, or undefined without content', () => {
    seedContent([bone, cloak, clam]);

    expect(rewardContentInfo({ itemId: bone.id })).toEqual({
      name: bone.name,
      sprite: bone.sprite,
      spritesheet: 'item',
    });
    expect(rewardContentInfo({ equipmentId: cloak.id })).toEqual({
      name: cloak.name,
      sprite: cloak.sprite,
      spritesheet: 'equipment',
    });
    expect(rewardContentInfo({ collectibleId: clam.id })).toEqual({
      name: clam.name,
      sprite: clam.sprite,
      spritesheet: 'collectible',
    });
    expect(rewardContentInfo({ itemId: 'unknown' as ItemId })).toBeUndefined();
  });

  it("resolves a recipe reward using the recipe's own name, but the crafted result's icon", () => {
    seedContent([
      cloak,
      cloakRecipe,
      ensureTradeskill({ id: tradeskillId, name: 'Tailoring' }),
    ]);

    expect(rewardContentInfo({ recipeId: cloakRecipe.id })).toEqual({
      name: recipeStylizedName(cloakRecipe),
      sprite: cloak.sprite,
      spritesheet: 'equipment',
    });
  });
});
