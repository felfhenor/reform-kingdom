import { getEntry } from '@helpers/content/content';
import { chaosState } from '@helpers/state-game';
import { isPostFelNode } from '@helpers/world-node/world-node-post-fel';
import {
  worldNodeByName,
  worldNodeGathering,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type {
  ChaosGatherTable,
  GameStateChaos,
  GatheringContent,
  GatheringId,
  GatherResult,
  ItemId,
} from '@interfaces';
import { compact, minBy, sortBy } from 'es-toolkit/compat';
import { isDraft } from 'immer';

const runResults = new WeakMap<
  GameStateChaos,
  Map<GatheringId, GatherResult[]>
>();

export function chaosGatherResolve(
  table: ChaosGatherTable,
  gathering: GatheringContent,
): GatherResult[] {
  const rows = table[gathering.id];
  if (!rows) return gathering.gatherResults;
  return compact(
    rows.map(
      ({ gatheringId, index }) =>
        getEntry<GatheringContent>(gatheringId)?.gatherResults[index],
    ),
  );
}

// Cached per chaos state so the result arrays stay stable for callers that cache on them.
export function gatherResultsForRun(
  gathering: GatheringContent,
): GatherResult[] {
  const chaos = chaosState();
  if (!chaos.gathering[gathering.id]) return gathering.gatherResults;
  if (isDraft(chaos)) return chaosGatherResolve(chaos.gathering, gathering);

  const cache = runResults.get(chaos) ?? new Map<GatheringId, GatherResult[]>();
  runResults.set(chaos, cache);
  const cached = cache.get(gathering.id);
  if (cached) return cached;

  const results = chaosGatherResolve(chaos.gathering, gathering);
  cache.set(gathering.id, results);
  return results;
}

function lowestTierOf(gathering: GatheringContent, itemId: ItemId): number {
  const tiers = gatherResultsForRun(gathering)
    .filter((result) => result.items.some((item) => item.itemId === itemId))
    .map((result) => result.levelRequirement ?? 0);
  return tiers.length > 0 ? Math.min(...tiers) : Infinity;
}

// Where this run gathers what content says comes from nodeName: the same map's node with it at the lowest tier.
export function chaosGatherNodeName(nodeName: string, itemId: ItemId): string {
  const entry = worldNodeByName(nodeName);
  if (!entry || Object.keys(chaosState().gathering).length === 0)
    return nodeName;

  const candidates = sortBy(
    worldNodesOfType('GatherNode').filter(
      (node) =>
        node.mapName === entry.mapName &&
        isPostFelNode(node) === isPostFelNode(entry),
    ),
    [(node) => (node.nodeName === nodeName ? 0 : 1), 'nodeName'],
  ).map((node) => {
    const gathering = worldNodeGathering(node);
    return {
      node,
      tier: gathering ? lowestTierOf(gathering, itemId) : Infinity,
    };
  });
  const best = minBy(candidates, 'tier');
  return best && best.tier !== Infinity ? best.node.nodeName : nodeName;
}
