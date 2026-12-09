import {
  findTeleportArrivalByTag,
  teleportNodeProperty,
} from '@helpers/pathfinding/pathfinding';
import { isWorldMapVisited } from '@helpers/world-node/world-map-discovery';
import { isWorldNodeVisible } from '@helpers/world-node/world-nodes';
import type { WorldNodeEntry } from '@interfaces';

// The node a map exit arrives at, if the party has been to that map.
export function worldNodeViewableArrival(
  entry: WorldNodeEntry,
): WorldNodeEntry | undefined {
  if (entry.nodeData.type !== 'TeleportNode') return undefined;

  const toTag = teleportNodeProperty(entry, 'toTag');
  const arrival = toTag ? findTeleportArrivalByTag(toTag) : undefined;
  return arrival &&
    isWorldMapVisited(arrival.mapName) &&
    isWorldNodeVisible(arrival)
    ? arrival
    : undefined;
}
