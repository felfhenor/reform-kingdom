import { ffModalClose } from '@felfhenor/ui/core';
import { combatOrdersMostEnabled } from '@helpers/combat/combat-order';
import { TASK_WIDGET_ENTRY_COUNT } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import { worldNodeLocate } from '@helpers/engine/ui';
import { contentDescription, contentName } from '@helpers/i18n/i18n-content';
import { isTaskUnavailableThisRun } from '@helpers/item/obtainable-this-run';
import { bestiaryAnalyzedCount } from '@helpers/kingdom/bestiary';
import { isContentRevealed } from '@helpers/lore/post-fel';
import {
  bestiaryState,
  tasksState,
  worldPartyState,
} from '@helpers/state-game';
import {
  isTaskRequirementCounter,
  taskRequirementNodeName,
  tasksOrdered,
} from '@helpers/task/task';
import { isWorldMapVisited } from '@helpers/world-node/world-map-discovery';
import { worldNodeByName } from '@helpers/world-node/world-nodes';
import type {
  GameStateTasks,
  ItemContent,
  TaskContent,
  TaskId,
  TaskRowViewModel,
  WorldNodeEntry,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

function taskProgress(
  task: TaskContent,
  tasks: GameStateTasks,
): TaskRowViewModel['progress'] {
  const { requirement } = task;
  if (isTaskRequirementCounter(requirement)) {
    return {
      current: tasks[task.id]?.progress ?? 0,
      target: requirement.quantity,
    };
  }
  if (requirement.kind === 'DefeatMonster') {
    const kills = bestiaryState()[requirement.monsterId]?.kills ?? 0;
    return cappedProgress(kills, requirement.quantity);
  }
  if (requirement.kind === 'AnalyzeMonsters') {
    const analyzed = bestiaryAnalyzedCount(bestiaryState());
    return cappedProgress(analyzed, requirement.quantity);
  }
  if (requirement.kind === 'SetCombatOrders') {
    const enabled = combatOrdersMostEnabled(worldPartyState());
    return cappedProgress(enabled, requirement.quantity);
  }
  return undefined;
}

function cappedProgress(
  current: number,
  target: number,
): TaskRowViewModel['progress'] {
  return { current: Math.min(current, target), target };
}

function taskLocateNode(task: TaskContent): WorldNodeEntry | undefined {
  const nodeName = taskRequirementNodeName(task.requirement);
  const node = nodeName ? worldNodeByName(nodeName) : undefined;
  return node && isWorldMapVisited(node.mapName) ? node : undefined;
}

function taskMovedNodeName(task: TaskContent): string | undefined {
  const { requirement } = task;
  if (requirement.kind !== 'GatherItem') return undefined;
  const nodeName = taskRequirementNodeName(requirement);
  return nodeName === requirement.nodeName ? undefined : nodeName;
}

function taskRowViewModel(
  task: TaskContent,
  tasks: GameStateTasks,
): TaskRowViewModel {
  const entry = tasks[task.id];
  const isComplete = !!entry?.completedAt;

  return {
    taskId: task.id,
    name: contentName(task),
    description: contentDescription(task),
    isComplete,
    isClaimed: !!entry?.claimedAt,
    progress: isComplete ? undefined : taskProgress(task, tasks),
    locateNode: isComplete ? undefined : taskLocateNode(task),
    movedNodeName: isComplete ? undefined : taskMovedNodeName(task),
    rewards: task.rewards.flatMap((reward) => {
      const content = getEntry<ItemContent>(reward.itemId);
      return content ? [{ ...reward, content }] : [];
    }),
  };
}

// Completed tasks stay listed so a reward earned off-map can still be claimed.
function isTaskVisible(task: TaskContent, tasks: GameStateTasks): boolean {
  if (!isContentRevealed(task)) return false;
  if (tasks[task.id]?.completedAt) return true;
  if (isTaskUnavailableThisRun(task)) return false;

  return !task.requireMapVisit || isWorldMapVisited(task.requireMapVisit);
}

function taskRowViewModelsByOrder(): TaskRowViewModel[] {
  const tasks = tasksState();
  return tasksOrdered()
    .filter((task) => isTaskVisible(task, tasks))
    .map((task) => taskRowViewModel(task, tasks));
}

// Unclaimed first so rewards waiting to be claimed stay near the top.
export function taskRowViewModels(): TaskRowViewModel[] {
  return sortBy(taskRowViewModelsByOrder(), (row) => (row.isClaimed ? 1 : 0));
}

export function tasksWidgetEntries(): TaskRowViewModel[] {
  return taskRowViewModelsByOrder()
    .filter((row) => !row.isClaimed)
    .slice(0, TASK_WIDGET_ENTRY_COUNT);
}

export function tasksClaimableIds(): TaskId[] {
  const tasks = tasksState();
  return tasksOrdered()
    .filter(
      (task) => !!tasks[task.id]?.completedAt && !tasks[task.id]?.claimedAt,
    )
    .map((task) => task.id);
}

export function taskNodeLocate(node: WorldNodeEntry): void {
  ffModalClose('tasks');
  worldNodeLocate(node);
}
