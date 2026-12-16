import {
  travelPathThroughNodesTo,
  travelRouteTo,
} from '@helpers/pathfinding/pathfinding-travel';
import { worldNodeByName } from '@helpers/world-node/world-nodes';
import type { DecreeRoute, WorldNodeEntry } from '@interfaces';

// Arriving at a gateway node fires whatever it does (usually a fight), so the caller decides which ones are acceptable stops.
export function decreeRouteTo(
  target: WorldNodeEntry,
  canStopAt: (gateway: WorldNodeEntry) => boolean,
): DecreeRoute | undefined {
  const route = travelRouteTo(target.nodeName, false);
  if (!route) return undefined;
  if (!route.blockedBy) return { hop: target, steps: route.path.length };

  const gateway = worldNodeByName(route.blockedBy);
  const steps = travelPathThroughNodesTo(target.nodeName)?.length;
  if (!gateway || steps === undefined || !canStopAt(gateway)) return undefined;

  return { hop: gateway, steps };
}
