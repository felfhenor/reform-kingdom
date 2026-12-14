import { getEntriesByType } from '@helpers/content/content';
import {
  exchangeEdictRewardCollectibleIds,
  exchangeRewardEquipmentIds,
} from '@helpers/exchange/exchange';
import { happeningChoiceEquipmentIds } from '@helpers/happening/happening-content';
import { isCollectibleDiscovered } from '@helpers/item/collectibles';
import { isMaterialDiscovered } from '@helpers/item/materials';
import {
  isTaskUnavailableThisRun,
  isUnobtainableThisRun,
  worldNodeDevelopmentObtainableMaxLevel,
} from '@helpers/item/obtainable-this-run';
import { isEquipmentDiscovered } from '@helpers/kingdom/armory';
import {
  bestiaryMonsters,
  isMonsterDiscovered,
} from '@helpers/kingdom/bestiary';
import { isPostFelNodeContent } from '@helpers/lore/post-fel';
import { globalEffectSumsState, tasksState } from '@helpers/state-game';
import { isWorkerRescued } from '@helpers/worker/worker-discovery';
import {
  WORLD_NODE_DEVELOPABLE_TYPES,
  WORLD_NODE_DEVELOPMENT_SELECTORS,
} from '@helpers/world-node/world-node-development-state';
import { isWorldNodeTypeRemoved } from '@helpers/world-node/world-nodes';
import type {
  CollectibleContent,
  CollectibleId,
  EquipmentContent,
  EquipmentId,
  HasPostFel,
  ItemContent,
  ItemId,
  RemembranceCategory,
  SourceTarget,
  TaskContent,
  TownContent,
  WorkerContent,
  WorldNodeDevelopableContent,
  WorldNodeDevelopableType,
} from '@interfaces';
import { WORLD_NODE_TYPE_BY_CONTENT_TYPE } from '@interfaces';
import { sumBy } from 'es-toolkit/compat';

// Stored on run records, so these stay English and are translated for display.
const REMEMBRANCE_DEVELOPMENT_NAMES: Record<WorldNodeDevelopableType, string> =
  {
    shrine: 'Shrine Development',
    outpost: 'Outpost Development',
    gathering: 'Gather Location Development',
  };

function findable<
  T extends HasPostFel & { id: string; unobtainable?: boolean },
>(entries: T[], target: (id: string) => SourceTarget): T[] {
  return obtainable(entries).filter(
    (entry) => !isUnobtainableThisRun(target(entry.id)),
  );
}

function remembranceCount<T>(
  name: string,
  entries: T[],
  isDone: (entry: T) => boolean,
): RemembranceCategory {
  return { name, current: entries.filter(isDone).length, max: entries.length };
}

function obtainable<T extends HasPostFel & { unobtainable?: boolean }>(
  entries: T[],
): T[] {
  return entries.filter((entry) => !entry.unobtainable && !entry.postFel);
}

export function remembranceCollectibles(): RemembranceCategory {
  const edictRewards = exchangeEdictRewardCollectibleIds();
  return remembranceCount(
    'Collectibles',
    findable(getEntriesByType<CollectibleContent>('collectible'), (id) => ({
      collectibleId: id as CollectibleId,
    })).filter((collectible) => !edictRewards.has(collectible.id)),
    (collectible) => isCollectibleDiscovered(collectible.id),
  );
}

export function remembranceMaterials(): RemembranceCategory {
  return remembranceCount(
    'Materials',
    findable(getEntriesByType<ItemContent>('item'), (id) => ({
      itemId: id as ItemId,
    })).filter((item) => !item.keyItem),
    (item) => isMaterialDiscovered(item.id),
  );
}

export function remembranceEquipment(): RemembranceCategory {
  const happeningRewards = new Set([
    ...exchangeRewardEquipmentIds(),
    ...happeningChoiceEquipmentIds(),
  ]);
  return remembranceCount(
    'Equipment',
    findable(getEntriesByType<EquipmentContent>('equipment'), (id) => ({
      equipmentId: id as EquipmentId,
    })).filter((equipment) => !happeningRewards.has(equipment.id)),
    (equipment) => isEquipmentDiscovered(equipment.id),
  );
}

export function remembranceBestiary(): RemembranceCategory {
  return remembranceCount(
    'Bestiary',
    bestiaryMonsters().filter((monster) => !monster.postFel),
    (monster) => isMonsterDiscovered(monster.id),
  );
}

// Town rosters reuse the worker pool, but those workers can never be rescued.
export function remembranceWorkers(): RemembranceCategory {
  const townWorkerIds = new Set(
    getEntriesByType<TownContent>('town').flatMap((town) =>
      town.gathering.workers.map((worker) => worker.workerId),
    ),
  );
  const rescuable = getEntriesByType<WorkerContent>('worker').filter(
    (worker) => !townWorkerIds.has(worker.id) && !worker.postFel,
  );

  return remembranceCount('Workers Rescued', rescuable, (worker) =>
    isWorkerRescued(worker.id),
  );
}

export function remembranceDevelopment(
  type: WorldNodeDevelopableType,
): RemembranceCategory {
  const levels = WORLD_NODE_DEVELOPMENT_SELECTORS[type]() ?? {};
  const contents = getEntriesByType<WorldNodeDevelopableContent>(type).filter(
    (content) => !isPostFelNodeContent(content),
  );

  return {
    name: REMEMBRANCE_DEVELOPMENT_NAMES[type],
    current: sumBy(contents, (content) =>
      Math.min(
        levels[content.name]?.level ?? 0,
        worldNodeDevelopmentObtainableMaxLevel(content),
      ),
    ),
    max: sumBy(contents, worldNodeDevelopmentObtainableMaxLevel),
  };
}

export function remembranceTasks(): RemembranceCategory {
  const tasks = tasksState();
  return remembranceCount(
    'Tasks',
    getEntriesByType<TaskContent>('task').filter(
      (task) => !task.postFel && !isTaskUnavailableThisRun(task),
    ),
    (task) => !!tasks[task.id]?.completedAt,
  );
}

export function remembranceCategories(): RemembranceCategory[] {
  return [
    remembranceCollectibles(),
    remembranceMaterials(),
    remembranceEquipment(),
    remembranceBestiary(),
    ...(globalEffectSumsState().workersDisabled ? [] : [remembranceWorkers()]),
    ...WORLD_NODE_DEVELOPABLE_TYPES.filter(
      (type) => !isWorldNodeTypeRemoved(WORLD_NODE_TYPE_BY_CONTENT_TYPE[type]),
    ).map(remembranceDevelopment),
    remembranceTasks(),
  ];
}
