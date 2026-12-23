import { categoryMessageLog } from '@helpers/combat/combat-log';
import { getEntriesByType, getEntry } from '@helpers/content/content';
import { recipeResultOwnedQuantity } from '@helpers/crafting/recipes';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { gatherDifficultyTier } from '@helpers/engine/difficulty-tier';
import { rangeLabel } from '@helpers/engine/leveled-range';
import { i18nNumber, t } from '@helpers/i18n/i18n';
import { contentName, contentNameById } from '@helpers/i18n/i18n-content';
import { gamestate, updateGamestate, workersState } from '@helpers/state-game';
import { workerNodeBlockReasonText } from '@helpers/worker/worker-assignment.ui';
import {
  isRecipeWorkerCraftable,
  recipeWorkerLevelRange,
  recipeWorkerStaminaCost,
  workerCraftAssignmentIsValid,
  workerCraftMissingMaterials,
  workerCraftTicksPerUnit,
  workerStartCrafting,
} from '@helpers/worker/worker-crafting';
import { workerOrderCount } from '@helpers/worker/worker-order';
import {
  kingdomWorkerStatsForLevel,
  workerStatsForLevel,
} from '@helpers/worker/worker-progression';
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
  WorkerRecipeOption,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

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
      'Worker',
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
    left: remaining === undefined ? undefined : i18nNumber(remaining),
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

function workerRecipeOption(
  recipe: RecipeContent,
  level: number,
  stamina: number,
): WorkerRecipeOption | undefined {
  if (!('itemId' in recipe.result)) return undefined;
  const item = getEntry<ItemContent>(recipe.result.itemId);
  if (!item) return undefined;

  const range = recipeWorkerLevelRange(recipe);
  const staminaCost = recipeWorkerStaminaCost(recipe);
  const disabled = stamina < staminaCost;

  return {
    recipeId: recipe.id,
    name: contentName(recipe),
    tradeskillName: contentNameById(recipe.tradeskillId) ?? '?',
    sprite: item.sprite,
    staminaCost,
    levelRangeLabel: rangeLabel(range),
    difficulty: gatherDifficultyTier(range, level),
    noXp: level > range.max,
    owned: recipeResultOwnedQuantity(recipe),
    disabled,
    disabledReason: disabled
      ? workerNodeBlockReasonText({
          kind: 'Stamina',
          need: staminaCost,
          have: stamina,
        })
      : undefined,
  };
}

export function workerRecipeOptions(
  worker: WorkerContent,
  level: number,
): WorkerRecipeOption[] {
  const stamina = workerStatsForLevel(worker, level).stamina;
  const options = getEntriesByType<RecipeContent>('recipe')
    .filter(isRecipeWorkerCraftable)
    .map((recipe) => workerRecipeOption(recipe, level, stamina))
    .filter((option): option is WorkerRecipeOption => !!option);

  return sortBy(options, [(o) => o.tradeskillName, (o) => o.name]);
}
