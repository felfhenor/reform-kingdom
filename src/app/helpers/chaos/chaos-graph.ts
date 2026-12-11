import { computed } from '@angular/core';
import { isRandomEventSlot } from '@helpers/happening/happening-slot';
import {
  mapMoveCostMatrices,
  teleportNodeProperty,
} from '@helpers/pathfinding/pathfinding';
import { NEIGHBOR_OFFSETS } from '@helpers/pathfinding/pathfinding-astar';
import {
  worldNodeLookup,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type { ChaosWorldGraph, WorldNodeEntry } from '@interfaces';
import { groupBy, sortBy, uniq } from 'es-toolkit/compat';

function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

function isOpenTile(
  costs: number[][],
  walls: Map<string, string>,
  x: number,
  y: number,
): boolean {
  return (
    Number.isFinite(costs[y]?.[x] ?? Number.POSITIVE_INFINITY) &&
    !walls.has(tileKey(x, y))
  );
}

function fillArea(
  costs: number[][],
  walls: Map<string, string>,
  areas: number[][],
  start: { x: number; y: number },
): void {
  const area = areas[start.y][start.x];
  const stack = [start];
  while (stack.length > 0) {
    const { x, y } = stack.pop()!;
    NEIGHBOR_OFFSETS.forEach(([dx, dy]) => {
      const next = { x: x + dx, y: y + dy };
      if (areas[next.y]?.[next.x] !== -1) return;
      if (!isOpenTile(costs, walls, next.x, next.y)) return;
      areas[next.y][next.x] = area;
      stack.push(next);
    });
  }
}

// Numbers each walled-off area of open tiles; node tiles are walls, since a path never crosses another node.
function openAreas(costs: number[][], walls: Map<string, string>): number[][] {
  const areas = costs.map((row) => row.map(() => -1));
  let next = 0;
  costs.forEach((row, y) =>
    row.forEach((_, x) => {
      if (areas[y][x] !== -1 || !isOpenTile(costs, walls, x, y)) return;
      areas[y][x] = next++;
      fillArea(costs, walls, areas, { x, y });
    }),
  );
  return areas;
}

// An area the node borders, or the node it sits right next to.
function touchKeys(
  entry: WorldNodeEntry,
  areas: number[][],
  walls: Map<string, string>,
): string[] {
  return NEIGHBOR_OFFSETS.flatMap(([dx, dy]) => {
    const x = entry.x + dx;
    const y = entry.y + dy;
    const wall = walls.get(tileKey(x, y));
    if (wall) return [`pair:${sortBy([entry.nodeName, wall]).join('|')}`];

    const area = areas[y]?.[x] ?? -1;
    return area >= 0 ? [`area:${area}`] : [];
  });
}

function mapLinks(mapName: string, entries: WorldNodeEntry[]): ChaosWorldGraph {
  const walls = new Map(
    entries.map((entry) => [tileKey(entry.x, entry.y), entry.nodeName]),
  );
  const areas = openAreas(mapMoveCostMatrices().get(mapName) ?? [], walls);
  const touches = entries.flatMap((entry) =>
    touchKeys(entry, areas, walls).map((key) => ({
      key,
      name: entry.nodeName,
    })),
  );
  const byKey = groupBy(touches, 'key');

  return Object.fromEntries(
    entries.map((entry) => {
      const keys = touches.filter((touch) => touch.name === entry.nodeName);
      const names = keys.flatMap(({ key }) =>
        byKey[key].map(({ name }) => name),
      );
      return [
        entry.nodeName,
        uniq(names).filter((name) => name !== entry.nodeName),
      ];
    }),
  );
}

function teleportArrivals(): [string, string][] {
  const teleports = worldNodesOfType('TeleportNode');
  return teleports.flatMap((node) => {
    const toTag = teleportNodeProperty(node, 'toTag');
    const arrival = teleports.find(
      (other) => teleportNodeProperty(other, 'tag') === toTag,
    );
    return arrival
      ? [[node.nodeName, arrival.nodeName] as [string, string]]
      : [];
  });
}

function chaosWorldGraphBuild(): ChaosWorldGraph {
  // Happening slots never wall off a route, so they're open ground here.
  const nodes = Object.values(worldNodeLookup().byName).filter(
    (entry) => !isRandomEventSlot(entry),
  );
  const graph: ChaosWorldGraph = Object.assign(
    {},
    ...Object.entries(groupBy(nodes, 'mapName')).map(([mapName, entries]) =>
      mapLinks(mapName, entries),
    ),
  );
  teleportArrivals().forEach(([from, to]) => graph[from]?.push(to));
  return graph;
}

// Built once per map load; nodes never move.
export const chaosWorldGraph = computed(() => chaosWorldGraphBuild());
