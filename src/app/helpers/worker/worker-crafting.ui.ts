import { categoryMessageLog } from '@helpers/combat/combat-log';
import { getEntry } from '@helpers/content/content';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { i18nLocale, t } from '@helpers/i18n/i18n';
import { contentName, contentNameById } from '@helpers/i18n/i18n-content';
import { gamestate, updateGamestate, workersState } from '@helpers/state-game';
import {
  workerCraftAssignmentIsValid,
  workerCraftMissingMaterials,
  workerCraftTicksPerUnit,
  workerStartCrafting,
} from '@helpers/worker/worker-crafting';
import { workerOrderCount } from '@helpers/worker/worker-order';
import { kingdomWorkerStatsForLevel } from '@helpers/worker/worker-progression';
import { workerTurnHome } from '@helpers/worker/worker-travel';
import type {
  CostItem,
  IsContentItem,
  ItemContent,
  RecipeContent,
  RecipeId,
  TradeskillId,
  WorkerContent,
  WorkerCraftAssignment,
  WorkerCraftSlot,
  WorkerId,
} from '@interfaces';

// A worker that's out gathering turns home with its haul and starts the craft there.
export async function workerAssignCraft(
  workerId: WorkerId,
  recipeId: RecipeId,
  count?: number,
): Promise<boolean> {
  const worker = gamestate().workers[workerId];
  if (!worker) return false;

  const remaining = workerOrderCount(count);
  const assignment: WorkerCraftAssignment = {
    recipeId,
    ...(remaining ? { remaining } : {}),
  };
  if (!workerCraftAssignmentIsValid(workerId, worker.level, assignment))
    return false;

  let assigned = false;
  await updateGamestate((state) => {
    const target = state.workers[workerId];
    if (!target) return state;

    target.assignment = assignment;
    workerStartCrafting(state, workerId, recipeId);
    assigned = true;

    return state;
  });
  if (!assigned) return false;

  const status = gamestate().workers[workerId]?.status;
  if (status?.kind === 'TravelingTo' || status?.kind === 'Gathering') {
    workerTurnHome(workerId, status);
  }

  const workerName = contentNameById(workerId);
  const recipeName = contentNameById(recipeId);
  if (workerName && recipeName) {
    categoryMessageLog(
      'Craft',
      t('workerCrafting.workerCrafting'),
      t('workerCrafting.wasAssignedToCraft', { workerName, recipeName }),
    );
  }
  analyticsSendDesignEvent(
    recipeName
      ? `Worker:AssignCraft:${analyticsSafeSegment(getEntry<IsContentItem>(recipeId)?.name ?? recipeName)}`
      : 'Worker:AssignCraft',
  );
  return true;
}

export function workerCraftRemainingTicks(
  workerId: WorkerId,
): number | undefined {
  const worker = workersState()[workerId];
  if (worker?.status.kind !== 'Crafting') return undefined;

  const content = getEntry<WorkerContent>(workerId);
  const recipe = getEntry<RecipeContent>(worker.status.recipeId);
  if (!content || !recipe) return undefined;

  const { craftSpeed } = kingdomWorkerStatsForLevel(content, worker.level);
  if (craftSpeed <= 0) return undefined;

  return (
    workerCraftTicksPerUnit(recipe, craftSpeed) - worker.status.ticksIntoCraft
  );
}

export function workerMissingMaterials(workerId: WorkerId): CostItem[] {
  const status = workersState()[workerId]?.status;
  if (status?.kind !== 'Crafting' || status.materialsHeld) return [];

  const recipe = getEntry<RecipeContent>(status.recipeId);
  return recipe ? workerCraftMissingMaterials(recipe) : [];
}

function workerCraftSlot(
  workerId: WorkerId,
  recipeId: RecipeId,
  waiting: boolean,
  remaining?: number,
): WorkerCraftSlot | undefined {
  const worker = getEntry<WorkerContent>(workerId);
  const recipe = getEntry<RecipeContent>(recipeId);
  if (!worker || !recipe || !('itemId' in recipe.result)) return undefined;

  const item = getEntry<ItemContent>(recipe.result.itemId);
  if (!item) return undefined;

  const params = {
    name: contentName(worker),
    name2: contentName(item),
    left: remaining?.toLocaleString(i18nLocale()),
  };
  const key =
    remaining === undefined
      ? waiting
        ? 'workerCrafting.isWaitingForMaterials'
        : 'workerCrafting.isCrafting'
      : waiting
        ? 'workerCrafting.isWaitingForMaterialsLeft'
        : 'workerCrafting.isCraftingLeft';
  return {
    workerId,
    sprite: item.sprite,
    waiting,
    tooltip: t(key, params),
    missing: workerMissingMaterials(workerId),
  };
}

export function workerCraftSlots(
  tradeskillId: TradeskillId,
): WorkerCraftSlot[] {
  const workers = workersState();

  return (Object.keys(workers) as WorkerId[])
    .map((workerId) => {
      const { status, assignment } = workers[workerId];
      if (status.kind !== 'Crafting') return undefined;
      if (
        getEntry<RecipeContent>(status.recipeId)?.tradeskillId !== tradeskillId
      )
        return undefined;

      return workerCraftSlot(
        workerId,
        status.recipeId,
        !status.materialsHeld,
        assignment?.remaining,
      );
    })
    .filter((slot): slot is WorkerCraftSlot => !!slot);
}
