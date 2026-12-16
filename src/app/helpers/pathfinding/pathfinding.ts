import { computed } from '@angular/core';
import {
  NODE_PASS_THROUGH_MOVE_COST,
  OFF_PATH_MOVE_COST,
  ON_PATH_MOVE_COST,
} from '@helpers/config';
import {
  happeningAtSlot,
  isRandomEventSlot,
} from '@helpers/happening/happening-slot';
import { allMaps } from '@helpers/maps';
import { weightedGridPathFind } from '@helpers/pathfinding/pathfinding-astar';
import {
  tiledLayerTileAt,
  tiledMapGetLayer,
  tiledObjectProperty,
} from '@helpers/pixi/tiled-map';
import { isWorldNodeGateOpen } from '@helpers/world-node/world-node-gate';
import {
  isWorldNodeCollectibleGateMet,
  worldNodeLookup,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type {
  CurrentLocation,
  PathNodeRule,
  TiledMap,
  TiledObject,
  TravelStep,
  WorldNodeEntry,
} from '@interfaces';

const DENSE_TILE_LAYER_NAME = 'Dense Tiles';
const DENSE_OBJECT_LAYER_NAME = 'Dense Objects';
const PATH_TILE_LAYER_NAME = 'Path Tiles';
const PATH_OBJECT_LAYER_NAME = 'Path Objects';

// (x, y) is the unrotated bottom-left pivot; rotating the corners
// around it is what makes a rotated bend tile resolve to the grid cell it's actually drawn into.
function objectWorldCorners(object: TiledObject): { x: number; y: number }[] {
  const angle = ((object.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return [
    { x: 0, y: 0 },
    { x: object.width, y: 0 },
    { x: 0, y: -object.height },
    { x: object.width, y: -object.height },
  ].map(({ x, y }) => ({
    x: object.x + x * cos - y * sin,
    y: object.y + x * sin + y * cos,
  }));
}

function forEachObjectTile(
  map: TiledMap,
  object: TiledObject,
  callback: (x: number, y: number) => void,
): void {
  const corners = objectWorldCorners(object);
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);

  const left = Math.floor(Math.min(...xs) / map.tilewidth);
  const right = Math.ceil(Math.max(...xs) / map.tilewidth) - 1;
  const top = Math.floor(Math.min(...ys) / map.tileheight);
  const bottom = Math.ceil(Math.max(...ys) / map.tileheight) - 1;

  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (y < 0 || y >= map.height || x < 0 || x >= map.width) continue;
      callback(x, y);
    }
  }
}

// Marks tiles from a named tile layer, then a named object layer.
function tiledMapLayerMatrix<T>(
  map: TiledMap,
  tileLayerName: string,
  objectLayerName: string,
  emptyValue: T,
  markedValue: T,
): T[][] {
  const matrix: T[][] = Array.from({ length: map.height }, () =>
    new Array<T>(map.width).fill(emptyValue),
  );

  const tileLayer = tiledMapGetLayer(map, tileLayerName);
  if (tileLayer) {
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (tiledLayerTileAt(tileLayer, x, y) !== 0) {
          matrix[y][x] = markedValue;
        }
      }
    }
  }

  const objectLayer = tiledMapGetLayer(map, objectLayerName);
  (objectLayer?.objects ?? []).forEach((object) => {
    forEachObjectTile(map, object, (x, y) => {
      matrix[y][x] = markedValue;
    });
  });

  return matrix;
}

export function tiledMapWalkabilityMatrix(map: TiledMap): number[][] {
  return tiledMapLayerMatrix(
    map,
    DENSE_TILE_LAYER_NAME,
    DENSE_OBJECT_LAYER_NAME,
    0,
    1,
  );
}

// Marks every tile the Path Tiles/Path Objects layers cover as "on path" -
// the preferred (but not exclusive) route for in-map pathfinding.
export function tiledMapPathMatrix(map: TiledMap): boolean[][] {
  return tiledMapLayerMatrix(
    map,
    PATH_TILE_LAYER_NAME,
    PATH_OBJECT_LAYER_NAME,
    false,
    true,
  );
}

// Impassable tiles cost infinity, path tiles are cheap, other open tiles cost more - draws pathfinding to paths.
export function tiledMapMoveCostMatrix(map: TiledMap): number[][] {
  const blocked = tiledMapWalkabilityMatrix(map);
  const onPath = tiledMapPathMatrix(map);

  return blocked.map((row, y) =>
    row.map((isBlocked, x) =>
      isBlocked
        ? Number.POSITIVE_INFINITY
        : onPath[y][x]
          ? ON_PATH_MOVE_COST
          : OFF_PATH_MOVE_COST,
    ),
  );
}

// Builds a mapName -> matrix lookup by running `compute` over every loaded map's Tiled data.
function mapMatrices<T>(compute: (map: TiledMap) => T[][]): Map<string, T[][]> {
  const matrices = new Map<string, T[][]>();

  allMaps().forEach((gameMap, mapName) => {
    matrices.set(mapName, compute(gameMap.data as TiledMap));
  });

  return matrices;
}

export const mapMoveCostMatrices = computed<Map<string, number[][]>>(() =>
  mapMatrices(tiledMapMoveCostMatrix),
);

// Called at load time so a save standing on a tile made unwalkable since (map edit,
// bad migration) doesn't strand the party there forever.
export function repairUnwalkableCurrentLocation(
  location: CurrentLocation,
): CurrentLocation {
  const cost =
    mapMoveCostMatrices().get(location.mapName)?.[location.y]?.[location.x] ??
    Number.POSITIVE_INFINITY;
  if (cost !== Number.POSITIVE_INFINITY) return location;

  const kingdom = worldNodesOfType('Kingdom')[0];
  if (!kingdom) return location;

  return { mapName: kingdom.mapName, x: kingdom.x, y: kingdom.y };
}

const mapPathMatrices = computed<Map<string, boolean[][]>>(() =>
  mapMatrices(tiledMapPathMatrix),
);

export function tileIsOnPath(mapName: string, x: number, y: number): boolean {
  return mapPathMatrices().get(mapName)?.[y]?.[x] ?? false;
}

function blocksPath(entry: WorldNodeEntry, nodeRule: PathNodeRule): boolean {
  if (!isRandomEventSlot(entry)) return true;
  return (
    nodeRule !== 'AvoidExceptHappenings' && !!happeningAtSlot(entry.nodeName)
  );
}

// Blocks every node tile except `allowedTiles` (the query's own from/to) so a path never cuts through another node.
function moveCostMatrixForQuery(
  mapName: string,
  allowedTiles: { x: number; y: number }[],
  nodeRule: PathNodeRule,
): number[][] | undefined {
  const baseMatrix = mapMoveCostMatrices().get(mapName);
  if (!baseMatrix) return undefined;

  const matrix = baseMatrix.map((row) => [...row]);
  const nodeCost =
    nodeRule === 'PassThrough'
      ? NODE_PASS_THROUGH_MOVE_COST
      : Number.POSITIVE_INFINITY;
  const nodesByX = worldNodeLookup().byPosition[mapName] ?? {};

  Object.entries(nodesByX).forEach(([xKey, byY]) => {
    const x = Number(xKey);

    Object.entries(byY).forEach(([yKey, entry]) => {
      const y = Number(yKey);
      if (allowedTiles.some((tile) => tile.x === x && tile.y === y)) return;
      if (!blocksPath(entry, nodeRule)) return;

      const cost = isWorldNodeGateOpen(entry)
        ? nodeCost
        : Number.POSITIVE_INFINITY;
      matrix[y][x] = Math.max(matrix[y][x], cost);
    });
  });

  return matrix;
}

// 'PassThrough' lets the route cross other nodes as a last resort instead of failing outright.
export function findInMapPath(
  mapName: string,
  from: { x: number; y: number },
  to: { x: number; y: number },
  nodeRule: PathNodeRule = 'AvoidExceptHappenings',
): TravelStep[] | undefined {
  if (from.x === to.x && from.y === to.y) return [];

  const matrix = moveCostMatrixForQuery(mapName, [from, to], nodeRule);
  if (!matrix) return undefined;

  const rawPath = weightedGridPathFind(matrix, from, to);
  if (!rawPath) return undefined;

  return rawPath
    .slice(1)
    .map(({ x, y }): TravelStep => ({ kind: 'Move', mapName, x, y }));
}

export function teleportNodeProperty(
  node: WorldNodeEntry,
  name: 'tag' | 'toTag',
): string | undefined {
  return tiledObjectProperty<string>(node.nodeData, name);
}

export function unlockedTeleportNodes(
  ignoreCollectibleGate = false,
): WorldNodeEntry[] {
  const teleportNodes = worldNodesOfType('TeleportNode');
  return ignoreCollectibleGate
    ? teleportNodes
    : teleportNodes.filter(isWorldNodeCollectibleGateMet);
}

// Tags are validated unique across every map, so this resolves to exactly one node.
export function findTeleportArrivalByTag(
  tag: string,
  ignoreCollectibleGate = false,
): WorldNodeEntry | undefined {
  return unlockedTeleportNodes(ignoreCollectibleGate).find(
    (node) => teleportNodeProperty(node, 'tag') === tag,
  );
}

// Handles a TeleportNode as the destination itself - crossing it, not just standing next to it.
export function travelPathViaTeleport(
  location: CurrentLocation,
  teleportNode: WorldNodeEntry,
  ignoreCollectibleGate = false,
  nodeRule: PathNodeRule = 'AvoidExceptHappenings',
): TravelStep[] | undefined {
  if (location.mapName !== teleportNode.mapName) return undefined;
  if (!ignoreCollectibleGate && !isWorldNodeCollectibleGateMet(teleportNode)) {
    return undefined;
  }

  const toTag = teleportNodeProperty(teleportNode, 'toTag');
  if (!toTag) return undefined;

  const arrival = findTeleportArrivalByTag(toTag, ignoreCollectibleGate);
  if (!arrival) return undefined;

  const toTeleportSteps = findInMapPath(
    location.mapName,
    location,
    teleportNode,
    nodeRule,
  );
  if (!toTeleportSteps) return undefined;

  const teleportStep: TravelStep = {
    kind: 'Teleport',
    mapName: arrival.mapName,
    x: arrival.x,
    y: arrival.y,
  };

  return [...toTeleportSteps, teleportStep];
}

// Neighboring maps reachable by a single teleport hop from `mapName`.
function mapGraphNeighbors(mapName: string): string[] {
  return unlockedTeleportNodes()
    .filter((node) => node.mapName === mapName)
    .map((node) => teleportNodeProperty(node, 'toTag'))
    .filter((tag): tag is string => !!tag)
    .map((tag) => findTeleportArrivalByTag(tag)?.mapName)
    .filter((neighborMapName): neighborMapName is string => !!neighborMapName);
}

// Fewest teleport hops between maps - scales Deaths Door duration.
export function mapHopsBetween(fromMapName: string, toMapName: string): number {
  if (fromMapName === toMapName) return 0;

  const visited = new Set<string>([fromMapName]);
  let frontier = [fromMapName];
  let hops = 0;

  while (frontier.length > 0) {
    hops++;
    const nextFrontier: string[] = [];

    for (const mapName of frontier) {
      for (const neighborMapName of mapGraphNeighbors(mapName)) {
        if (neighborMapName === toMapName) return hops;
        if (visited.has(neighborMapName)) continue;

        visited.add(neighborMapName);
        nextFrontier.push(neighborMapName);
      }
    }

    frontier = nextFrontier;
  }

  return hops;
}
