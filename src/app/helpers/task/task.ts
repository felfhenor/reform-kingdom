import { chaosGatherNodeName } from '@helpers/chaos/chaos-gather-run';
import { getEntriesByType, getEntry } from '@helpers/content/content';
import { globalEffectSumsState } from '@helpers/state-game';
import { isWorldNodeNameRemoved } from '@helpers/world-node/world-nodes';
import type {
  TaskContent,
  TaskRequirement,
  TaskRequirementCounter,
  TownContent,
  TrainerContent,
} from '@interfaces';
import { TaskRequirementCounterKinds } from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

export function tasksOrdered(): TaskContent[] {
  return sortBy(getEntriesByType<TaskContent>('task'), (task) => task.order);
}

export function isTaskRequirementCounter(
  requirement: TaskRequirement,
): requirement is TaskRequirementCounter {
  return TaskRequirementCounterKinds.includes(
    requirement.kind as TaskRequirementCounter['kind'],
  );
}

// The world node a requirement is fulfilled at, if it's tied to one.
export function taskRequirementNodeName(
  requirement: TaskRequirement,
): string | undefined {
  switch (requirement.kind) {
    case 'GatherItem':
      return chaosGatherNodeName(requirement.nodeName, requirement.itemId);
    case 'ClearEncounter':
    case 'ShrineLevel':
      return requirement.nodeName;
    case 'LearnTeaching':
      return getEntry<TrainerContent>(requirement.trainerId)?.name;
    case 'VisitTown':
    case 'TownReputationTier':
      return getEntry<TownContent>(requirement.townId)?.name;
    default:
      return undefined;
  }
}

// Set at a node, or on a feature, this run's edicts removed.
export function isTaskImpossibleThisRun(task: TaskContent): boolean {
  const sums = globalEffectSumsState();
  const kind = task.requirement.kind;
  if (kind === 'CraftRecipe' || kind === 'TradeskillLevel') {
    if (sums.tradeskillsDisabled) return true;
  }
  if (kind === 'RescueWorker' && sums.workersDisabled) return true;

  const nodeName = taskRequirementNodeName(task.requirement);
  return !!nodeName && isWorldNodeNameRemoved(nodeName);
}
