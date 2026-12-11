import { chaosWorldGraph } from '@helpers/chaos/chaos-graph';
import {
  isWorldNodeEdictGateMet,
  isWorldNodeTypeRemoved,
  kingdomNodeGet,
  worldNodeByName,
  worldNodeCollectibleGate,
  worldNodeCollectibleGateIds,
} from '@helpers/world-node/world-nodes';
import type { CollectibleId, WorldNodeEntry } from '@interfaces';

// Must match the game's own gate checks; the reach spec holds the two side by side.
export function chaosIsNodeOpen(
  entry: WorldNodeEntry,
  owned: Set<CollectibleId>,
): boolean {
  if (isWorldNodeTypeRemoved(entry.nodeData.type)) return false;
  if (!isWorldNodeEdictGateMet(entry)) return false;

  const required = [
    ...worldNodeCollectibleGateIds(entry),
    ...(worldNodeCollectibleGate(entry)?.requiredCollectibleIds ?? []),
  ];
  return required.every((collectibleId) => owned.has(collectibleId));
}

// Every node the party can stand on from the Kingdom while holding `owned`.
export function chaosReachableNodes(owned: Set<CollectibleId>): Set<string> {
  const graph = chaosWorldGraph();
  const start = kingdomNodeGet()?.nodeName;
  const reached = new Set<string>(start ? [start] : []);
  const frontier = [...reached];

  while (frontier.length > 0) {
    (graph[frontier.pop()!] ?? []).forEach((next) => {
      const entry = worldNodeByName(next);
      if (reached.has(next) || !entry || !chaosIsNodeOpen(entry, owned)) return;
      reached.add(next);
      frontier.push(next);
    });
  }

  return reached;
}
