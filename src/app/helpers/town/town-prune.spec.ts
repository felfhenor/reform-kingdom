import { ensureCommissionOffer } from '@helpers/content/ensure-commission';
import { ensureEquipment, ensureItem } from '@helpers/content/ensure-item';
import { ensureRecipe } from '@helpers/content/ensure-recipe';
import { ensureTown } from '@helpers/content/ensure-town';
import { ensureTradeskill } from '@helpers/content/ensure-tradeskill';
import { pruneInvalidTowns } from '@helpers/town/town-prune';
import type {
  CommissionOfferId,
  EquipmentId,
  GameStateTowns,
  ItemId,
  RecipeId,
  TownCommissionSlotId,
  TownId,
  TradeskillId,
  WorkerId,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';
import { beforeEach, describe, expect, it } from 'vitest';

import { buildTownNodeState, buildTownStockEntry } from '@/testing/builders';
import { seedContent } from '@/testing/content';

const townId = 'larsia' as TownId;
const darwinId = 'darwin' as WorkerId;
const newHireId = 'new-hire' as WorkerId;
const oreId = 'copper-ore' as ItemId;
const swordId = 'sword' as EquipmentId;
const blacksmithingId = 'blacksmithing' as TradeskillId;
const offerId = 'offer-a' as CommissionOfferId;
const recipeId = 'ring-recipe' as RecipeId;

function seedTown(workers: WorkerId[] = [darwinId]): void {
  seedContent([
    ensureTown({
      id: townId,
      gathering: {
        workers: workers.map((workerId) => ({ workerId, level: 1 })),
      },
    }),
    ensureItem({ id: oreId }),
    ensureEquipment({ id: swordId }),
    ensureTradeskill({ id: blacksmithingId, name: 'Blacksmithing' }),
    ensureCommissionOffer({ id: offerId }),
    ensureRecipe({ id: recipeId }),
  ]);
}

function prunedTown(towns: GameStateTowns) {
  return pruneInvalidTowns(towns)[townId];
}

beforeEach(() => seedTown());

describe('pruneInvalidTowns', () => {
  it('drops towns whose id no longer resolves to content', () => {
    expect(
      pruneInvalidTowns({ ['gone' as TownId]: buildTownNodeState() }),
    ).toEqual({});
  });

  it('keeps existing progress on a valid town', () => {
    const existing = buildTownNodeState({
      lastProcessedTick: { worker: 42 },
      reputation: 350,
      hiddenGold: 1200,
      materials: { [oreId]: 8 },
      stock: [buildTownStockEntry(swordId, 3)],
    });

    expect(prunedTown({ [townId]: existing })).toMatchObject({
      lastProcessedTick: { worker: 42 },
      reputation: 350,
      hiddenGold: 1200,
      materials: { [oreId]: 8 },
      stock: existing.stock,
    });
  });

  it('backfills every missing field on a legacy entry', () => {
    const legacy = { [townId]: {} } as unknown as GameStateTowns;

    expect(prunedTown(legacy)).toMatchObject(
      buildTownNodeState({ workers: prunedTown(legacy).workers }),
    );
  });

  it('drops materials, stock, commission slots and specialty priority that no longer resolve to content', () => {
    const slot = (offerId: string) => ({
      id: `slot-${offerId}` as TownCommissionSlotId,
      commissionOfferId: offerId as CommissionOfferId,
      requirements: [],
      generatedAtTick: 0,
    });
    const priority = (recipeId: string) => ({
      recipeId: recipeId as RecipeId,
      failureCount: 1,
    });

    const result = prunedTown({
      [townId]: buildTownNodeState({
        materials: { [oreId]: 5, ['gone' as ItemId]: 2 },
        stock: [
          buildTownStockEntry(swordId),
          buildTownStockEntry('gone' as EquipmentId),
        ],
        commissionSlots: [slot(offerId), slot('gone')],
        specialtyPriority: [priority(recipeId), priority('gone')],
      }),
    });

    expect(result.materials).toEqual({ [oreId]: 5 });
    expect(
      result.stock.map((entry) => entry.equipmentItem.equipmentId),
    ).toEqual([swordId]);
    expect(result.commissionSlots).toEqual([slot(offerId)]);
    expect(result.specialtyPriority).toEqual([priority(recipeId)]);
  });

  it('drops tradeskills that no longer exist and re-seeds known ones from content', () => {
    const tradeskills = prunedTown({
      [townId]: buildTownNodeState({
        tradeskills: { ['gone' as TradeskillId]: { level: 3 } },
      }),
    }).tradeskills;

    expect(tradeskills).toEqual({ [blacksmithingId]: { level: 1 } });
  });

  it('drops workers no longer on the roster and adds newly-added ones', () => {
    seedTown([darwinId, newHireId]);
    const darwin = { level: 4 } as never;

    const workers = prunedTown({
      [townId]: buildTownNodeState({
        workers: { [darwinId]: darwin, ['removed' as WorkerId]: darwin },
      }),
    }).workers;

    expect(sortBy(Object.keys(workers))).toEqual([darwinId, newHireId]);
    expect(workers[darwinId]).toBe(darwin);
  });
});
