import { PATHFINDING_HOP_TREE_CACHE_MAX } from '@helpers/config';
import { happeningAtSlot } from '@helpers/happening/happening-slot';
import { travelPathBaseTotalTicks } from '@helpers/hero/travel-cost-base';
import { discoveredCollectibleCount } from '@helpers/item/collectibles';
import { allMaps } from '@helpers/maps';
import {
  findInMapPath,
  findTeleportArrivalByTag,
  teleportNodeProperty,
  travelPathViaTeleport,
  unlockedTeleportNodes,
} from '@helpers/pathfinding/pathfinding';
import {
  happeningsState,
  worldCurrentLocationState,
} from '@helpers/state-game';
import { isPartyAtNode } from '@helpers/world';
import { isWorldNodeGateOpen } from '@helpers/world-node/world-node-gate';
import { outpostsWithTeleportUnlocked } from '@helpers/world-node/world-node-outpost';
import { isWorldNodeUnbeaten } from '@helpers/world-node/world-node-uncleared';
import {
  isWorldNodeCollectibleGateMet,
  worldNodeAt,
  worldNodeByName,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type {
  CurrentLocation,
  GameStateHappenings,
  OutpostRouting,
  PathNodeRule,
  TravelRoute,
  TravelRouteEdge,
  TravelRouteHopTree,
  TravelStep,
  WorldNodeEntry,
} from '@interfaces';
import { minBy } from 'es-toolkit/compat';

// Dijkstra node id: '' is the origin, or a gateway arrival's own nodeName (globally unique) - landing
// on that tile is exactly what a hop does, so it doubles as a waypoint key.
const ROUTE_START_KEY = '';

// One edge per gateway, so the walk to it is pathed once however many arrivals it fans out to.
function teleportNodeEdges(ignoreCollectibleGate: boolean): TravelRouteEdge[] {
  return unlockedTeleportNodes(ignoreCollectibleGate).flatMap(
    (gateway): TravelRouteEdge[] => {
      const toTag = teleportNodeProperty(gateway, 'toTag');
      const arrival = toTag
        ? findTeleportArrivalByTag(toTag, ignoreCollectibleGate)
        : undefined;
      return arrival ? [{ gateway, arrivals: [arrival] }] : [];
    },
  );
}

function outpostEdges(outposts: WorldNodeEntry[]): TravelRouteEdge[] {
  return outposts.map((gateway) => ({
    gateway,
    arrivals: outposts.filter(
      (arrival) => arrival.nodeName !== gateway.nodeName,
    ),
  }));
}

// 'Unlocked' reads save-state outpost levels, so content-only tooling (ignoreCollectibleGate) never mixes them in.
function routableOutposts(
  outpostRouting: OutpostRouting,
  ignoreCollectibleGate: boolean,
): WorldNodeEntry[] {
  if (outpostRouting === 'AllMaxed') {
    const outposts = worldNodesOfType('Outpost');
    return ignoreCollectibleGate
      ? outposts
      : outposts.filter(isWorldNodeCollectibleGateMet);
  }
  return outpostRouting === 'Unlocked' && !ignoreCollectibleGate
    ? outpostsWithTeleportUnlocked()
    : [];
}

function routeWaypoints(
  location: CurrentLocation,
  edges: TravelRouteEdge[],
): Map<string, CurrentLocation> {
  const waypoints = new Map<string, CurrentLocation>([
    [ROUTE_START_KEY, location],
  ]);
  edges.forEach(({ arrivals }) =>
    arrivals.forEach((arrival) => waypoints.set(arrival.nodeName, arrival)),
  );
  return waypoints;
}

// Cost uses base tick cost (not the A* search weight, and not buff-boosted, so routes stay cache-stable); the jump itself is free.
function routeWalkToGateway(
  from: CurrentLocation,
  gateway: WorldNodeEntry,
  nodeRule: PathNodeRule,
): { steps: TravelStep[]; cost: number } | undefined {
  const steps = findInMapPath(from.mapName, from, gateway, nodeRule);
  return steps
    ? { steps, cost: travelPathBaseTotalTicks(steps, from) }
    : undefined;
}

function teleportStepTo(arrival: WorldNodeEntry): TravelStep {
  return {
    kind: 'Teleport',
    mapName: arrival.mapName,
    x: arrival.x,
    y: arrival.y,
  };
}

// Dijkstra over every hop arrival (plus the origin) so a destination behind multiple hops still
// resolves via the cheapest chain, not just the first one found; linear-scan min-pick is fine since the graph is tiny.
function routeHopTree(
  location: CurrentLocation,
  edges: TravelRouteEdge[],
  nodeRule: PathNodeRule,
): TravelRouteHopTree {
  const waypoints = routeWaypoints(location, edges);

  const dist = new Map<string, number>([[ROUTE_START_KEY, 0]]);
  const stepsFromStart = new Map<string, TravelStep[]>([[ROUTE_START_KEY, []]]);
  const unvisited = new Set(waypoints.keys());

  while (unvisited.size > 0) {
    const currentKey = minBy(
      [...unvisited],
      (key) => dist.get(key) ?? Number.POSITIVE_INFINITY,
    );
    const currentDist =
      currentKey === undefined ? undefined : dist.get(currentKey);
    if (currentKey === undefined || currentDist === undefined) break;

    unvisited.delete(currentKey);
    const currentPos = waypoints.get(currentKey)!;
    const currentSteps = stepsFromStart.get(currentKey)!;

    edges
      .filter(({ gateway }) => gateway.mapName === currentPos.mapName)
      .forEach(({ gateway, arrivals }) => {
        const walk = routeWalkToGateway(currentPos, gateway, nodeRule);
        if (!walk) return;

        const candidateDist = currentDist + walk.cost;
        arrivals.forEach((arrival) => {
          if (
            candidateDist >=
            (dist.get(arrival.nodeName) ?? Number.POSITIVE_INFINITY)
          ) {
            return;
          }
          dist.set(arrival.nodeName, candidateDist);
          stepsFromStart.set(arrival.nodeName, [
            ...currentSteps,
            ...walk.steps,
            teleportStepTo(arrival),
          ]);
        });
      });
  }

  return { waypoints, dist, stepsFromStart };
}

function travelPathViaHops(
  { waypoints, dist, stepsFromStart }: TravelRouteHopTree,
  destination: WorldNodeEntry,
  nodeRule: PathNodeRule,
): TravelStep[] | undefined {
  let bestSteps: TravelStep[] | undefined;
  let bestCost = Number.POSITIVE_INFINITY;

  waypoints.forEach((pos, key) => {
    if (pos.mapName !== destination.mapName) return;
    const waypointDist = dist.get(key);
    if (waypointDist === undefined) return;

    const finalLegSteps = findInMapPath(
      destination.mapName,
      pos,
      destination,
      nodeRule,
    );
    if (!finalLegSteps) return;

    const totalCost =
      waypointDist + travelPathBaseTotalTicks(finalLegSteps, pos);
    if (totalCost < bestCost) {
      bestCost = totalCost;
      bestSteps = [...stepsFromStart.get(key)!, ...finalLegSteps];
    }
  });

  return bestSteps;
}

// Cleared when maps reload, a collectible is found (can flip a gated TeleportNode - see
// unlockedTeleportNodes - or open a CollectibleGate) or the +5 outpost set changes; otherwise (origin, destination) always resolves the same.
let cachedMapsRef: ReturnType<typeof allMaps> | undefined;
let cachedDiscoveredCollectibleCount: number | undefined;
let cachedOutpostTeleportKey: string | undefined;
// Occupied slots block party paths, so any spawn or expiry clears the cache.
let cachedActiveHappenings: GameStateHappenings['active'] | undefined;
const pathFromCache = new Map<string, TravelStep[] | undefined>();
// Every destination from one origin shares the same hop chains; capped so a moving origin can't grow it.
const hopTreeCache = new Map<string, TravelRouteHopTree>();

function cachedRouteHopTree(
  key: string,
  build: () => TravelRouteHopTree,
): TravelRouteHopTree {
  const cached = hopTreeCache.get(key);
  if (cached) {
    // Re-insert so eviction drops the least recently used tree.
    hopTreeCache.delete(key);
    hopTreeCache.set(key, cached);
    return cached;
  }

  const oldestKey = hopTreeCache.keys().next().value;
  if (
    hopTreeCache.size >= PATHFINDING_HOP_TREE_CACHE_MAX &&
    oldestKey !== undefined
  ) {
    hopTreeCache.delete(oldestKey);
  }

  const tree = build();
  hopTreeCache.set(key, tree);
  return tree;
}

function pathFromCacheKey(
  location: CurrentLocation,
  destinationNodeName: string,
  allowTeleport: boolean,
  ignoreCollectibleGate: boolean,
  nodeRule: PathNodeRule,
  outpostRouting: OutpostRouting,
): string {
  return `${location.mapName}:${location.x}:${location.y}::${destinationNodeName}::${allowTeleport}:${ignoreCollectibleGate}:${nodeRule}:${outpostRouting}`;
}

// Pure by-location variant, so non-party travelers (workers) can path from an arbitrary origin, not just the hero
// party's current tile. `ignoreCollectibleGate` is for content-only debug/analysis tooling; NPC town workers pass `outpostRouting = 'None'`.
export function travelPathFrom(
  location: CurrentLocation,
  destinationNodeName: string,
  allowTeleport = true,
  ignoreCollectibleGate = false,
  nodeRule: PathNodeRule = 'AvoidExceptHappenings',
  outpostRouting: OutpostRouting = 'Unlocked',
): TravelStep[] | undefined {
  // Idle town workers ask about every node each tick, so other maps are ruled out before the cache checks.
  if (
    !allowTeleport &&
    worldNodeByName(destinationNodeName)?.mapName !== location.mapName
  ) {
    return undefined;
  }

  const currentMaps = allMaps();
  const currentDiscoveredCollectibleCount = discoveredCollectibleCount();
  const currentOutpostTeleportKey = outpostsWithTeleportUnlocked()
    .map((entry) => entry.nodeName)
    .join('|');
  const currentActiveHappenings = happeningsState().active;
  if (
    currentMaps !== cachedMapsRef ||
    currentActiveHappenings !== cachedActiveHappenings ||
    currentDiscoveredCollectibleCount !== cachedDiscoveredCollectibleCount ||
    currentOutpostTeleportKey !== cachedOutpostTeleportKey
  ) {
    cachedMapsRef = currentMaps;
    cachedDiscoveredCollectibleCount = currentDiscoveredCollectibleCount;
    cachedOutpostTeleportKey = currentOutpostTeleportKey;
    cachedActiveHappenings = currentActiveHappenings;
    pathFromCache.clear();
    hopTreeCache.clear();
  }

  const key = pathFromCacheKey(
    location,
    destinationNodeName,
    allowTeleport,
    ignoreCollectibleGate,
    nodeRule,
    outpostRouting,
  );
  if (pathFromCache.has(key)) return pathFromCache.get(key);

  const path = computeTravelPathFrom(
    location,
    destinationNodeName,
    allowTeleport,
    ignoreCollectibleGate,
    nodeRule,
    outpostRouting,
  );
  pathFromCache.set(key, path);
  return path;
}

function computeTravelPathFrom(
  location: CurrentLocation,
  destinationNodeName: string,
  allowTeleport: boolean,
  ignoreCollectibleGate: boolean,
  nodeRule: PathNodeRule,
  outpostRouting: OutpostRouting,
): TravelStep[] | undefined {
  const destination = worldNodeByName(destinationNodeName);
  if (!destination) return undefined;
  if (!ignoreCollectibleGate && !isWorldNodeGateOpen(destination)) {
    return undefined;
  }

  // Traveling "to" a TeleportNode means crossing it, not just standing next
  // to it - so the jump to its paired arrival tile is part of this path.
  if (destination.nodeData.type === 'TeleportNode') {
    return allowTeleport
      ? travelPathViaTeleport(
          location,
          destination,
          ignoreCollectibleGate,
          nodeRule,
        )
      : undefined;
  }

  const isSameMap = location.mapName === destination.mapName;
  if (!allowTeleport) {
    return isSameMap
      ? findInMapPath(location.mapName, location, destination, nodeRule)
      : undefined;
  }

  const outposts = routableOutposts(outpostRouting, ignoreCollectibleGate);
  const outpostHopStartsHere =
    outposts.length > 1 &&
    outposts.some((outpost) => outpost.mapName === location.mapName);
  if (isSameMap && !outpostHopStartsHere) {
    return findInMapPath(location.mapName, location, destination, nodeRule);
  }

  const treeKey = pathFromCacheKey(
    location,
    '',
    allowTeleport,
    ignoreCollectibleGate,
    nodeRule,
    outpostRouting,
  );
  const tree = cachedRouteHopTree(treeKey, () =>
    routeHopTree(
      location,
      [...teleportNodeEdges(ignoreCollectibleGate), ...outpostEdges(outposts)],
      nodeRule,
    ),
  );

  return travelPathViaHops(tree, destination, nodeRule);
}

export function travelPathTo(
  destinationNodeName: string,
  allowTeleport = true,
  ignoreCollectibleGate = false,
): TravelStep[] | undefined {
  return travelPathFrom(
    worldCurrentLocationState(),
    destinationNodeName,
    allowTeleport,
    ignoreCollectibleGate,
    'Avoid',
  );
}

function occupiedSlotAt(step: TravelStep): string | undefined {
  const node = worldNodeAt(step.mapName, step.x, step.y);
  return node && happeningAtSlot(node.nodeName) ? node.nodeName : undefined;
}

// Standing on an unresolved happening, the party can only go back the way it came.
function travelRouteBackFromToll(
  destinationNodeName: string,
  stopAtHappenings: boolean,
): TravelRoute | undefined {
  const toll = happeningsState().toll;
  if (!toll) return undefined;

  const back = travelPathFrom(
    toll.from,
    destinationNodeName,
    true,
    false,
    'Avoid',
  );
  if (back) {
    return {
      nodeName: destinationNodeName,
      path: [{ kind: 'Move', ...toll.from }, ...back],
    };
  }
  return stopAtHappenings
    ? { nodeName: toll.slotName, path: [], blockedBy: toll.slotName }
    : undefined;
}

function isPartyAtToll(destinationNodeName: string): boolean {
  const slotName = happeningsState().toll?.slotName;
  return (
    !!slotName &&
    slotName !== destinationNodeName &&
    isPartyAtNode(slotName) &&
    !!happeningAtSlot(slotName)
  );
}

function travelRouteToHappening(
  destinationNodeName: string,
): TravelRoute | undefined {
  const through = travelPathFrom(
    worldCurrentLocationState(),
    destinationNodeName,
    true,
    false,
    'AvoidExceptHappenings',
  );
  const stop = (through ?? []).findIndex((step) => !!occupiedSlotAt(step));
  const blockedBy = through?.[stop] ? occupiedSlotAt(through[stop]) : undefined;
  if (!through || !blockedBy) return undefined;

  return { nodeName: blockedBy, path: through.slice(0, stop + 1), blockedBy };
}

// Crossing a node fires nothing, so only an unbeaten encounter or a live happening has to be stopped at.
function routeStopAt(step: TravelStep): string | undefined {
  const node = worldNodeAt(step.mapName, step.x, step.y);
  if (!node) return undefined;
  return happeningAtSlot(node.nodeName) || isWorldNodeUnbeaten(node)
    ? node.nodeName
    : undefined;
}

function travelRouteThroughNodes(
  destinationNodeName: string,
  stopAtHappenings: boolean,
): TravelRoute | undefined {
  const path = travelPathThroughNodesTo(destinationNodeName);
  if (!path) return undefined;

  const stop = path.findIndex(
    (step, index) => index < path.length - 1 && !!routeStopAt(step),
  );
  const blockedBy = stop === -1 ? undefined : routeStopAt(path[stop]);
  if (!blockedBy) return { nodeName: destinationNodeName, path };
  if (!stopAtHappenings && happeningAtSlot(blockedBy)) return undefined;

  return { nodeName: blockedBy, path: path.slice(0, stop + 1), blockedBy };
}

// A happening or uncleared node walling off the only route stops the party at it, like a toll; Auto Mode ignores happenings.
export function travelRouteTo(
  destinationNodeName: string,
  stopAtHappenings = true,
): TravelRoute | undefined {
  if (isPartyAtToll(destinationNodeName)) {
    return travelRouteBackFromToll(destinationNodeName, stopAtHappenings);
  }

  const path = travelPathTo(destinationNodeName);
  if (path) return { nodeName: destinationNodeName, path };

  const happeningRoute = stopAtHappenings
    ? travelRouteToHappening(destinationNodeName)
    : undefined;
  return (
    happeningRoute ??
    travelRouteThroughNodes(destinationNodeName, stopAtHappenings)
  );
}

// Last-resort path for a node walled in behind other nodes, crossing as few of them as it can.
export function travelPathThroughNodesTo(
  destinationNodeName: string,
): TravelStep[] | undefined {
  return travelPathFrom(
    worldCurrentLocationState(),
    destinationNodeName,
    true,
    false,
    'PassThrough',
  );
}
