import { gatherResultsForRun } from '@helpers/chaos/chaos-gather-run';
import {
  worldNodeGathering,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type { GatheringContent, GatherResult, MaterialId } from '@interfaces';

// Keyed by (this run's results, level) - level only ever increases, so a level-up is just a miss, never stale.
const resultsAtLevelCache = new WeakMap<
  GatherResult[],
  Map<number, GatherResult[]>
>();

// No levelRequirement = always available; otherwise must match the level exactly.
export function gatheringResultsAtLevel(
  gathering: GatheringContent,
  level: number,
): GatherResult[] {
  const all = gatherResultsForRun(gathering);
  const byLevel =
    resultsAtLevelCache.get(all) ?? new Map<number, GatherResult[]>();
  const cached = byLevel.get(level);
  if (cached) return cached;

  const results = all.filter(
    (result) =>
      result.levelRequirement === undefined ||
      result.levelRequirement === level,
  );

  byLevel.set(level, results);
  resultsAtLevelCache.set(all, byLevel);
  return results;
}

// Floors at 1 so an over-reduced node still takes a tick per cycle.
export function gatheringEffectiveGatherTime(
  gathering: GatheringContent,
  level: number,
): number {
  return Math.max(
    1,
    gathering.gatherTime - gathering.gatherReductionPerUpgradeLevel * level,
  );
}

// Ignores discovery/level (unlike `worldNodeGatherMaterialIds`) - lets `pruneInvalidDecreeGatherClauses` tell "not unlocked yet" apart from "no longer exists".
export function allGatherableMaterialIds(): MaterialId[] {
  const ids = new Set<MaterialId>();

  worldNodesOfType('GatherNode').forEach((entry) => {
    const gathering = worldNodeGathering(entry);
    if (!gathering) return;

    gathering.gatherResults.forEach((result) => {
      result.items.forEach((item) => ids.add(item.itemId));
    });
  });

  return [...ids];
}
