/**
 * Validates CollectibleGate content: each gate is placed on a map as a
 * CollectibleGate node, and every required collectible exists, is
 * obtainable (a node source must be placed on a map), and is listed once.
 */

import { getEntriesByType, getEntry } from '@helpers/content/content';
import { getCollectibleSource } from '@helpers/item/collectible-source';
import { worldNodeByName } from '@helpers/world-node/world-nodes';
import type {
  AnalysisCheck,
  AnalysisRunResult,
  CollectibleContent,
  CollectibleGateBlocker,
  CollectibleGateContent,
  CollectibleId,
  HappeningContent,
} from '@interfaces';
import { uniq } from 'es-toolkit/compat';

function requiredCollectibleProblem(
  collectibleId: CollectibleId,
): string | undefined {
  const collectible = getEntry<CollectibleContent>(collectibleId);
  if (!collectible) return `"${collectibleId}" is not a collectible`;
  if (collectible.unobtainable) return `"${collectible.name}" is unobtainable`;
  const source = getCollectibleSource(collectibleId);
  if (!source) return `"${collectible.name}" has no source`;
  // A happening spawns on its maps' event slots, so it has no node of its own.
  if (
    source.type === 'node' &&
    !worldNodeByName(source.name) &&
    getEntry<HappeningContent>(source.name)?.__type !== 'happening'
  ) {
    return `"${collectible.name}" drops from "${source.name}", which is not placed on any map`;
  }
  return undefined;
}

function blockerProblems(
  gate: CollectibleGateContent,
  blocker: CollectibleGateBlocker,
): (string | undefined)[] {
  return [
    gate.requiredCollectibleIds.includes(blocker.collectibleId)
      ? undefined
      : `blocker "${blocker.flag}" names a collectible the gate does not require`,
    blocker.description
      ? undefined
      : `blocker "${blocker.flag}" has no description`,
  ];
}

function gateProblems(gate: CollectibleGateContent): string[] {
  const node = worldNodeByName(gate.name);
  const placementProblem = !node
    ? 'is not placed on any map'
    : node.nodeData.type !== 'CollectibleGate'
      ? `is placed as a "${node.nodeData.type}" node, not "CollectibleGate"`
      : undefined;

  const requiredIds = gate.requiredCollectibleIds;
  const duplicateCount = requiredIds.length - uniq(requiredIds).length;

  return [
    placementProblem,
    requiredIds.length === 0 ? 'requires no collectibles' : undefined,
    duplicateCount > 0
      ? `lists ${duplicateCount} collectible(s) more than once`
      : undefined,
    ...requiredIds.map(requiredCollectibleProblem),
    ...(gate.blockedBy ?? []).flatMap((blocker) =>
      blockerProblems(gate, blocker),
    ),
  ].filter((problem): problem is string => !!problem);
}

function checkGate(gate: CollectibleGateContent): AnalysisCheck {
  const problems = gateProblems(gate);
  const id = `collectiblegates:${gate.id}`;

  return problems.length > 0
    ? {
        id,
        label: gate.name,
        status: 'fail',
        message: `${gate.name}: ${problems.join('; ')}.`,
      }
    : {
        id,
        label: gate.name,
        status: 'pass',
        message: `${gate.name} is placed and requires ${gate.requiredCollectibleIds.length} obtainable collectible(s).`,
      };
}

export function runCollectibleGatesAnalysis(): AnalysisRunResult {
  const gates = getEntriesByType<CollectibleGateContent>('collectiblegate');
  const checks = gates.map(checkGate);
  const failures = checks.filter((c) => c.status === 'fail').length;

  return {
    checks,
    summary:
      failures === 0
        ? `Every collectible gate (${gates.length} checked) is placed and requires only obtainable collectibles.`
        : `${failures} of ${gates.length} collectible gate(s) have a placement or requirement problem.`,
  };
}
