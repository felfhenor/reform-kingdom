import { getEntry } from '@helpers/content/content';
import { travelPathBaseTotalTicks } from '@helpers/hero/travel-cost-base';
import { isMaterialDiscovered } from '@helpers/item/materials';
import { travelPathFrom } from '@helpers/pathfinding/pathfinding-travel';
import {
  isWorkerCombatNode,
  isWorkerCombatNodeUnlocked,
  workerCanFightFor,
} from '@helpers/worker/worker-combat';
import {
  workerCraftAssignmentIsValid,
  workerCraftUnitAvailable,
} from '@helpers/worker/worker-crafting';
import { workerStatsForLevel } from '@helpers/worker/worker-progression';
import { workerGatherNodeHasItem } from '@helpers/worker/worker-shared';
import { isWorldNodeVisited } from '@helpers/world-node/world-node-visit';
import { kingdomNodeGet } from '@helpers/world-node/world-nodes';
import type {
  ItemId,
  PathNodeRule,
  RecipeContent,
  WorkerAssignment,
  WorkerContent,
  WorkerGatherAssignment,
  WorkerId,
  WorkerIdleReason,
  WorkerMaterialSource,
  WorkerMaterialSourceNode,
  WorkerNodeBlockInput,
  WorkerNodeBlockReason,
  WorkerState,
} from '@interfaces';
import { sortBy, uniq } from 'es-toolkit/compat';

// One-way only - the return trip is never stamina-gated (deliberate design
// decision: stamina is a one-way "how far can this worker be sent" budget).
export function workerStaminaCostToNode(
  nodeName: string,
  allowTeleport = true,
  nodeRule: PathNodeRule = 'AvoidExceptHappenings',
): number | undefined {
  const kingdom = kingdomNodeGet();
  if (!kingdom) return undefined;

  const path = travelPathFrom(
    kingdom,
    nodeName,
    allowTeleport,
    false,
    nodeRule,
  );
  if (!path) return undefined;

  return travelPathBaseTotalTicks(path, kingdom);
}

function workerNodeSkillBlock(
  input: WorkerNodeBlockInput,
): WorkerNodeBlockReason | undefined {
  const { mode, level, minLevel, requiredPower, power, combatSpeed } = input;
  if (mode === 'Gather') {
    return (minLevel ?? 0) > level
      ? { kind: 'Level', need: minLevel ?? 0 }
      : undefined;
  }

  if (requiredPower === undefined || (combatSpeed ?? 0) <= 0) {
    return { kind: 'CannotFight' };
  }
  return (power ?? 0) < requiredPower
    ? { kind: 'Power', need: requiredPower, have: power ?? 0 }
    : undefined;
}

// First failing check, skill before route, so the reason names what to train.
export function workerNodeBlockReason(
  input: WorkerNodeBlockInput,
): WorkerNodeBlockReason | undefined {
  const skill = workerNodeSkillBlock(input);
  if (skill) return skill;

  const { routeCost, stamina } = input;
  if (routeCost === undefined) return { kind: 'NoRoute' };
  return routeCost > stamina
    ? { kind: 'Stamina', need: routeCost, have: stamina }
    : undefined;
}

export function workerMaterialOptionsFrom(
  nodes: WorkerMaterialSourceNode[],
  itemIdsByNode: Record<string, ItemId[]>,
): WorkerMaterialSource[] {
  const byCost = sortBy(nodes, (node) => node.staminaCost ?? Infinity);
  const itemIds = uniq(
    byCost.flatMap((node) => itemIdsByNode[node.nodeName] ?? []),
  );

  return itemIds.map((itemId) => {
    const sources = byCost.filter((node) =>
      itemIdsByNode[node.nodeName]?.includes(itemId),
    );
    const disabled = sources.every((node) => node.disabled);
    return {
      itemId,
      nodeNames: sources.map((node) => node.nodeName),
      disabled,
      blockReason: disabled ? sources[0]?.blockReason : undefined,
    };
  });
}

export function canWorkerReachNode(
  nodeName: string,
  stamina: number,
  allowTeleport = true,
): boolean {
  const cost = workerStaminaCostToNode(nodeName, allowTeleport);
  return cost !== undefined && cost <= stamina;
}

// Any AtDuchy counts - a worker whose route failed parks there with its assignment still set.
// A fresh craft also starts without materials, so only a recipe storage can't supply counts as waiting.
export function workerIdleReason({
  status,
}: WorkerState): WorkerIdleReason | undefined {
  if (status.kind === 'AtDuchy') return 'AtDuchy';
  if (status.kind !== 'Crafting' || status.materialsHeld) return undefined;

  const recipe = getEntry<RecipeContent>(status.recipeId);
  return recipe && !workerCraftUnitAvailable(recipe)
    ? 'WaitingForMaterials'
    : undefined;
}

// Shared validity check for workerAssign/auto-redeploy/migrate.
export function workerAssignmentIsValid(
  workerId: WorkerId,
  level: number,
  assignment: WorkerAssignment,
): boolean {
  return 'recipeId' in assignment
    ? workerCraftAssignmentIsValid(workerId, level, assignment)
    : workerGatherAssignmentIsValid(workerId, level, assignment);
}

function workerCombatAssignmentIsValid(
  content: WorkerContent,
  level: number,
  assignment: WorkerGatherAssignment,
): boolean {
  const { nodeName, itemId } = assignment;
  const stamina = workerStatsForLevel(content, level).stamina;

  return (
    isWorkerCombatNodeUnlocked(nodeName) &&
    isMaterialDiscovered(itemId) &&
    workerCanFightFor(content, level, nodeName, itemId, true) &&
    canWorkerReachNode(nodeName, stamina, content.canUseTeleports)
  );
}

// Combat jobs share the gather shape; the node's type tells them apart.
export function workerGatherAssignmentIsValid(
  workerId: WorkerId,
  level: number,
  assignment: WorkerGatherAssignment,
): boolean {
  const content = getEntry<WorkerContent>(workerId);
  if (!content) return false;

  if (isWorkerCombatNode(assignment.nodeName)) {
    return workerCombatAssignmentIsValid(content, level, assignment);
  }

  const stamina = workerStatsForLevel(content, level).stamina;

  return (
    isWorldNodeVisited(assignment.nodeName) &&
    workerGatherNodeHasItem(assignment.nodeName, assignment.itemId) &&
    canWorkerReachNode(assignment.nodeName, stamina, content.canUseTeleports)
  );
}
