import type { Signal } from '@angular/core';
import { signal } from '@angular/core';
import type { GameMap, TiledMap, TiledTileset } from '@interfaces';

const _allMaps = signal<Map<string, GameMap>>(new Map());
export const allMaps: Signal<Map<string, GameMap>> = _allMaps.asReadonly();

const RANDOM_EVENT_SLOT_PREFIX = 'RandomEvent:';

// Mappers give every slot the same placeholder name, but nodes are keyed by name.
export function mapsNameRandomEventSlots(maps: Map<string, GameMap>): void {
  maps.forEach((gameMap, mapName) => {
    (gameMap.data as TiledMap).layers
      .flatMap((layer) => layer.objects ?? [])
      .filter((object) => object.type === 'RandomEvent')
      .forEach((object) => {
        object.name = `${RANDOM_EVENT_SLOT_PREFIX}${mapName}:${object.id}`;
      });
  });
}

export function randomEventSlotMapName(nodeName: string): string | undefined {
  return nodeName.startsWith(RANDOM_EVENT_SLOT_PREFIX)
    ? nodeName.split(':')[1]
    : undefined;
}

export function setAllMaps(state: Map<string, GameMap>): void {
  mapsNameRandomEventSlots(state);
  _allMaps.set(new Map(state));
}

let baseMaps = new Map<string, GameMap>();

export function mapsSnapshotBase(): void {
  baseMaps = new Map(allMaps());
}

export function mapsBase(): GameMap[] {
  return [...baseMaps.values()];
}

export function mapsRestoreBase(): void {
  setAllMaps(baseMaps);
}

let baseTilesets: Record<string, TiledTileset> = Object.create(null);

export function setBaseTilesets(tilesets: Record<string, TiledTileset>): void {
  baseTilesets = tilesets;
}

export function baseTilesetGet(name: string): TiledTileset | undefined {
  return baseTilesets[name];
}

export function getMap(name: string): GameMap | undefined {
  return allMaps().get(name);
}
