import { t } from '@helpers/i18n/i18n';
import { allMaps, setAllMaps } from '@helpers/maps';
import { tiledMapWalkabilityMatrix } from '@helpers/pathfinding/pathfinding';
import { tiledMapGetLayer } from '@helpers/pixi/tiled-map';
import {
  tiledObjectTilePosition,
  worldNodeMapsBuild,
} from '@helpers/world-node/world-nodes';
import type {
  GameMap,
  ModBundle,
  ModMapPatch,
  TiledMap,
  TiledObject,
} from '@interfaces';
import { max } from 'es-toolkit/compat';

const NODE_LAYER_NAME = 'Explore Nodes';

function modMapNodeNames(maps: Map<string, GameMap>): Set<string> {
  return new Set(Object.keys(worldNodeMapsBuild(maps).byName));
}

function modMapObjectError(
  map: TiledMap,
  object: TiledObject,
  takenNames: Set<string>,
): string | undefined {
  if (!object.name) return t('modValidation.mapObjectWithoutName');
  if (takenNames.has(object.name)) {
    return t('modValidation.mapNodeTaken', { name: object.name });
  }

  const { x, y } = tiledObjectTilePosition(map, object);
  const blocked = tiledMapWalkabilityMatrix(map)[y]?.[x];
  if (blocked !== 0)
    return t('modValidation.mapNodeBlocked', { name: object.name });
  return undefined;
}

function modMapWithObjects(map: TiledMap, objects: TiledObject[]): TiledMap {
  const copy = structuredClone(map);
  const layer = tiledMapGetLayer(copy, NODE_LAYER_NAME);
  const allObjects = copy.layers.flatMap((l) => l.objects ?? []);
  let nextId = (max(allObjects.map((object) => object.id)) ?? 0) + 1;

  objects.forEach((object) => {
    layer?.objects?.push({ ...object, id: nextId++ });
  });
  return copy;
}

function modMapPatchErrors(
  patch: ModMapPatch,
  maps: Map<string, GameMap>,
): string[] {
  const base = maps.get(patch.map)?.data as TiledMap | undefined;
  if (!base || !tiledMapGetLayer(base, NODE_LAYER_NAME)) {
    return [
      t('modValidation.mapPatchWithoutLayer', {
        map: patch.map,
        layer: NODE_LAYER_NAME,
      }),
    ];
  }

  const takenNames = modMapNodeNames(maps);
  return patch.objects
    .map((object) => modMapObjectError(base, object, takenNames))
    .filter((error) => error !== undefined)
    .map((error) => `${patch.map}: ${error}`);
}

function modApplyMapPatches(
  bundle: ModBundle,
  maps: Map<string, GameMap>,
  errors: string[],
): void {
  bundle.mapPatches.forEach((patch) => {
    const patchErrors = modMapPatchErrors(patch, maps);
    errors.push(...patchErrors);
    if (patchErrors.length > 0) return;

    const base = maps.get(patch.map)?.data as TiledMap;
    maps.set(patch.map, {
      name: patch.map,
      data: modMapWithObjects(base, patch.objects),
    });
  });
}

function modApplyNewMaps(
  bundle: ModBundle,
  maps: Map<string, GameMap>,
  errors: string[],
): void {
  Object.entries(bundle.maps).forEach(([name, data]) => {
    if (maps.has(name)) {
      errors.push(t('modValidation.mapExists', { map: name }));
      return;
    }

    const takenNames = modMapNodeNames(maps);
    const clash = Object.keys(
      worldNodeMapsBuild(new Map([[name, { name, data }]])).byName,
    ).find((nodeName) => takenNames.has(nodeName));

    if (clash)
      errors.push(t('modValidation.mapNodeClash', { map: name, name: clash }));
    else maps.set(name, { name, data });
  });
}

export function modApplyMaps(bundle: ModBundle): string[] {
  const errors: string[] = [];
  const maps = new Map(allMaps());
  modApplyNewMaps(bundle, maps, errors);
  modApplyMapPatches(bundle, maps, errors);
  setAllMaps(maps);
  return errors;
}
