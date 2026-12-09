import { WORKER_MAX_LEVEL } from '@helpers/config';
import { gatherDifficultyTier } from '@helpers/engine/difficulty-tier';
import { rangeLabel } from '@helpers/engine/leveled-range';
import { i18nLocale, t } from '@helpers/i18n/i18n';
import {
  getMaterialQuantity,
  isMaterialDiscovered,
} from '@helpers/item/materials';
import {
  workerMaterialOptionsFrom,
  workerNodeBlockReason,
  workerStaminaCostToNode,
} from '@helpers/worker/worker-assignment';
import {
  isWorkerCombatNodeUnlocked,
  workerCombatGrantsXp,
  workerCombatItemDrops,
  workerCombatNodeLevel,
  workerCombatPower,
} from '@helpers/worker/worker-combat';
import { workerStatsForLevel } from '@helpers/worker/worker-progression';
import { worldNodeGatherMaterialIds } from '@helpers/world-node/world-node-gathering-discovery';
import { rewardContentInfo } from '@helpers/world-node/world-node-rewards';
import { isWorldNodeVisited } from '@helpers/world-node/world-node-visit';
import {
  worldNodeByName,
  worldNodeGathering,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type {
  ItemId,
  WorkerAssignment,
  WorkerAssignmentKind,
  WorkerAssignmentMaterialOption,
  WorkerAssignmentMode,
  WorkerAssignmentNodeOption,
  WorkerContent,
  WorkerNodeBlockInput,
  WorkerNodeBlockReason,
  WorldNodeEntry,
} from '@interfaces';
import { minBy, sortBy, uniq } from 'es-toolkit/compat';

export function workerAssignmentKind(
  assignment: WorkerAssignment,
): WorkerAssignmentKind | undefined {
  if ('recipeId' in assignment) return 'Craft';

  const type = worldNodeByName(assignment.nodeName)?.nodeData.type;
  if (type === 'GatherNode') return 'Gather';
  if (type === 'ExploreNode') return 'Combat';
  return undefined;
}

function nodeOptionRoute(nodeName: string, worker: WorkerContent) {
  const routeCost = workerStaminaCostToNode(nodeName, worker.canUseTeleports);
  return {
    routeCost,
    // With no worker route, show what the hero's looser route would cost.
    staminaCost:
      routeCost ?? workerStaminaCostToNode(nodeName, true, 'PassThrough'),
  };
}

function nodeOptionBlock(
  input: WorkerNodeBlockInput,
): Pick<
  WorkerAssignmentNodeOption,
  'disabled' | 'blockReason' | 'disabledReason'
> {
  const blockReason = workerNodeBlockReason(input);
  return {
    disabled: !!blockReason,
    blockReason,
    disabledReason: blockReason
      ? workerNodeBlockReasonText(blockReason)
      : undefined,
  };
}

function gatherNodeOption(
  node: WorldNodeEntry,
  worker: WorkerContent,
  level: number,
): WorkerAssignmentNodeOption {
  const range = worldNodeGathering(node)?.workerLevelRange;
  const { routeCost, staminaCost } = nodeOptionRoute(node.nodeName, worker);
  const stamina = workerStatsForLevel(worker, level).stamina;

  return {
    nodeName: node.nodeName,
    entry: node,
    staminaCost,
    levelRangeLabel: range ? rangeLabel(range) : '?',
    difficulty: range ? gatherDifficultyTier(range, level) : undefined,
    noXp: level > (range?.max ?? WORKER_MAX_LEVEL),
    ...nodeOptionBlock({
      mode: 'Gather',
      routeCost,
      stamina,
      level,
      minLevel: range?.min,
    }),
  };
}

function combatNodeOption(
  node: WorldNodeEntry,
  worker: WorkerContent,
  level: number,
): WorkerAssignmentNodeOption {
  const stats = workerStatsForLevel(worker, level);
  const requiredPower = workerCombatNodeLevel(node.nodeName);
  const power = workerCombatPower(worker, level);
  const noXp = !workerCombatGrantsXp(worker, level, node.nodeName);
  const { routeCost, staminaCost } = nodeOptionRoute(node.nodeName, worker);
  const tooWeak = requiredPower === undefined || power < requiredPower;

  return {
    nodeName: node.nodeName,
    entry: node,
    staminaCost,
    requiredPower,
    difficulty: tooWeak ? 'TooHigh' : noXp ? 'Trivial' : 'Easy',
    noXp,
    ...nodeOptionBlock({
      mode: 'Combat',
      routeCost,
      stamina: stats.stamina,
      level,
      requiredPower,
      power,
      combatSpeed: stats.combatSpeed,
    }),
  };
}

// Every node the mode could ever target, disabled (not hidden) when out of reach for this worker.
export function workerAssignmentNodeOptions(
  mode: WorkerAssignmentMode,
  worker: WorkerContent,
  level: number,
): WorkerAssignmentNodeOption[] {
  const options =
    mode === 'Gather'
      ? worldNodesOfType('GatherNode')
          .filter((node) => isWorldNodeVisited(node.nodeName))
          .map((node) => gatherNodeOption(node, worker, level))
      : worldNodesOfType('ExploreNode')
          .filter((node) => isWorkerCombatNodeUnlocked(node.nodeName))
          .map((node) => combatNodeOption(node, worker, level));

  return sortBy(options, (option) => option.nodeName);
}

function workerAssignmentItemIds(
  mode: WorkerAssignmentMode,
  nodeName: string,
): ItemId[] {
  if (mode === 'Combat') {
    return uniq(
      workerCombatItemDrops(nodeName, true).map((drop) => drop.itemId),
    ).filter((itemId) => isMaterialDiscovered(itemId));
  }

  const node = worldNodeByName(nodeName);
  return node ? worldNodeGatherMaterialIds(node) : [];
}

function localeNumber(value?: number): string | undefined {
  return value?.toLocaleString(i18nLocale());
}

export function workerNodeBlockReasonText(
  reason: WorkerNodeBlockReason,
): string {
  switch (reason.kind) {
    case 'CannotFight':
      return t('workerAssignment.cannotFight');
    case 'Power':
      return t('workerAssignment.needsPower', {
        need: localeNumber(reason.need),
        have: localeNumber(reason.have),
      });
    case 'Level':
      return t('workerAssignment.needsLevel', {
        need: localeNumber(reason.need),
      });
    case 'NoRoute':
      return t('workerAssignment.noRoute');
    case 'Stamina':
      return t('workerAssignment.needsStamina', {
        need: localeNumber(reason.need),
        have: localeNumber(reason.have),
      });
  }
}

// Takes computed node options so route searches don't rerun on material count changes.
export function workerAssignmentMaterialOptions(
  mode: WorkerAssignmentMode,
  nodeOptions: WorkerAssignmentNodeOption[],
): WorkerAssignmentMaterialOption[] {
  const itemIdsByNode = Object.fromEntries(
    nodeOptions.map((node) => [
      node.nodeName,
      workerAssignmentItemIds(mode, node.nodeName),
    ]),
  );

  const options = workerMaterialOptionsFrom(nodeOptions, itemIdsByNode)
    .map((source): WorkerAssignmentMaterialOption | undefined => {
      const info = rewardContentInfo({ itemId: source.itemId });
      if (!info) return undefined;
      return {
        ...info,
        id: source.itemId,
        owned: getMaterialQuantity(source.itemId),
        nodeNames: source.nodeNames,
        disabled: source.disabled,
        disabledReason: source.blockReason
          ? workerNodeBlockReasonText(source.blockReason)
          : undefined,
      };
    })
    .filter((option): option is WorkerAssignmentMaterialOption => !!option);

  return sortBy(options, (option) => option.name);
}

export function workerAssignmentCheapestNode(
  nodeOptions: WorkerAssignmentNodeOption[],
  nodeNames: string[],
): string | undefined {
  return minBy(
    nodeOptions.filter(
      (option) => !option.disabled && nodeNames.includes(option.nodeName),
    ),
    (option) => option.staminaCost ?? Infinity,
  )?.nodeName;
}
