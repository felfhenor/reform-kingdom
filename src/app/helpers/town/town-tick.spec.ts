import { ensureCommissionOffer } from '@helpers/content/ensure-commission';
import { ensureRecipe } from '@helpers/content/ensure-recipe';
import { ensureTown } from '@helpers/content/ensure-town';
import { worldTownsState } from '@helpers/state-game';
import { townSpecialtyPriorityProcessTick } from '@helpers/town/crafting/town-craft-priority-state';
import { townCraftProcessTick } from '@helpers/town/crafting/town-craft-queue';
import { townShopProcessTick } from '@helpers/town/shop/town-shop-tick';
import { townCommissionProcessTick } from '@helpers/town/town-commission-generate';
import {
  isTownDueForUpdate,
  markTownSubsystemProcessed,
} from '@helpers/town/town-tick';
import { townWorkerProcessTick } from '@helpers/town/worker/town-worker-tick';
import type {
  CommissionOfferId,
  EquipmentId,
  ItemId,
  RecipeId,
  TownId,
  TownNodeState,
  TownTickSubsystem,
  WorkerId,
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

function seedTown(
  numTicks: number,
  lastProcessedTick?: TownNodeState['lastProcessedTick'],
): void {
  seedGamestate((state) => {
    state.clock.numTicks = numTicks;
    if (lastProcessedTick) {
      state.world.towns[townId] = buildTownNodeState({ lastProcessedTick });
    }
  });
}

describe('isTownDueForUpdate', () => {
  it('is due once the interval has passed since that subsystem last ran', () => {
    seedTown(1000, { worker: 900 });

    expect(isTownDueForUpdate(townId, 'worker', 101)).toBe(false);
    expect(isTownDueForUpdate(townId, 'worker', 100)).toBe(true);
    expect(isTownDueForUpdate(townId, 'raid', 1000)).toBe(true);
  });

  it('is never due for a town never visited', () => {
    seedTown(1000);

    expect(isTownDueForUpdate(townId, 'worker', 1)).toBe(false);
  });
});

describe('markTownSubsystemProcessed', () => {
  const mark = (interval: number) =>
    inTick(() => markTownSubsystemProcessed(townId, 'craft', interval));

  it('stamps the current tick on that subsystem alone', () => {
    seedTown(1234, { worker: 1 });

    mark(60);

    expect(worldTownsState()[townId].lastProcessedTick).toEqual({
      worker: 1,
      craft: 1234,
    });
  });

  it('skips an every-tick subsystem and a town never visited', () => {
    seedTown(1234, {});
    mark(1);
    expect(worldTownsState()[townId].lastProcessedTick).toEqual({});

    seedTown(1234);
    mark(60);
    expect(worldTownsState()).toEqual({});
  });
});

describe('town subsystem ticks', () => {
  const now = 1000;
  const offerId = 'offer' as CommissionOfferId;
  const ringRecipe = ensureRecipe({
    id: 'ring-recipe' as RecipeId,
    requirements: [{ itemId: 'gem' as ItemId, quantity: 2 }],
  });

  // Each subsystem has pending work here, so a due tick always changes the town.
  function seedBusyTown(
    lastProcessedTick?: TownNodeState['lastProcessedTick'],
  ) {
    seedContent([
      ringRecipe,
      ensureCommissionOffer({ id: offerId }),
      ensureTown({
        id: townId,
        crafting: { uniqueRecipeIds: [ringRecipe.id] },
        traders: { itemExpirationTimer: 100 },
        defense: {
          quests: {
            commissions: [
              { commissionOfferId: offerId, weight: 1, persistent: true },
            ],
          },
        },
      }),
    ]);
    seedGamestate((state) => {
      state.clock.numTicks = now;
      if (!lastProcessedTick) return;
      state.world.towns[townId] = buildTownNodeState({
        lastProcessedTick,
        craftQueue: [
          buildTownCraftQueueEntry({ recipeId: 'gone' as RecipeId }),
        ],
        stock: [buildTownStockEntry('sword' as EquipmentId, 0)],
        workers: {
          ['darwin' as WorkerId]: {
            level: 1,
            location: { mapName: '', x: 0, y: 0 },
            status: { kind: 'Resting', ticksIntoRest: 0 },
            assignment: null,
          },
        },
      });
    });
  }

  it.each<[TownTickSubsystem, () => void]>([
    ['craft', townCraftProcessTick],
    ['specialty', townSpecialtyPriorityProcessTick],
    ['shop', townShopProcessTick],
    ['worker', townWorkerProcessTick],
    ['quest', townCommissionProcessTick],
  ])(
    '%s leaves a town alone until it is due, and skips one never visited',
    (subsystem, tick) => {
      seedBusyTown({ [subsystem]: now });
      const notDue = worldTownsState()[townId];
      inTick(tick);
      expect(worldTownsState()[townId]).toBe(notDue);

      seedBusyTown({});
      const due = worldTownsState()[townId];
      inTick(tick);
      expect(worldTownsState()[townId]).not.toEqual(due);

      seedBusyTown();
      inTick(tick);
      expect(worldTownsState()).toEqual({});
    },
  );
});
