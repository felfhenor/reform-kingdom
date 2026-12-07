import {
  tiledLayerTileAt,
  tiledMapHasGaps,
  tiledMapsNodeTileIds,
  tiledMapsTilesetImagePaths,
  tiledObjectSpriteFrame,
  tiledTilesetForGid,
  tiledTileSourceRect,
} from '@helpers/pixi/tiled-map';
import type {
  TiledLayer,
  TiledMap,
  TiledObject,
  TiledTileset,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

function buildTileset(overrides: Partial<TiledTileset> = {}): TiledTileset {
  return {
    firstgid: 1,
    name: 'terrain',
    image: '../mapdata/maptiles.png',
    imagewidth: 1600,
    imageheight: 1088,
    columns: 25,
    tilewidth: 64,
    tileheight: 64,
    margin: 0,
    spacing: 0,
    tilecount: 425,
    ...overrides,
  };
}

function buildMap(overrides: Partial<TiledMap> = {}): TiledMap {
  return {
    width: 2,
    height: 2,
    tilewidth: 64,
    tileheight: 64,
    tilesets: [buildTileset()],
    layers: [],
    ...overrides,
  };
}

describe('Tiled Map Helper Functions', () => {
  describe('tiledMapHasGaps', () => {
    const layer = (data: number[]): TiledLayer => ({
      id: 1,
      name: 'Tiles',
      type: 'tilelayer',
      visible: true,
      width: 2,
      height: 2,
      data,
    });

    it('is false when every cell is covered by some tile layer', () => {
      const map = buildMap({
        layers: [layer([1, 0, 1, 0]), layer([0, 2, 0, 2])],
      });
      expect(tiledMapHasGaps(map)).toBe(false);
    });

    it('is true when a cell is empty on every tile layer', () => {
      const map = buildMap({
        layers: [layer([1, 0, 1, 0]), layer([0, 2, 0, 0])],
      });
      expect(tiledMapHasGaps(map)).toBe(true);
    });
  });

  describe('tiledMapsNodeTileIds', () => {
    const nodeLayer = (objects: Partial<TiledObject>[]): TiledLayer => ({
      id: 2,
      name: 'Nodes',
      type: 'objectgroup',
      visible: true,
      objects: objects as TiledObject[],
    });

    it('collects unique tileset-local ids of world-node tiles, ignoring decor and other tilesets', () => {
      const tileset = buildTileset({
        name: 'landmarks',
        firstgid: 10,
        tilecount: 5,
      });
      const flippedGid = (0x80000000 | 12) >>> 0;
      const map = buildMap({
        tilesets: [buildTileset({ name: 'terrain', tilecount: 9 }), tileset],
        layers: [
          nodeLayer([
            { type: 'Kingdom', gid: 11 },
            { type: 'ExploreNode', gid: flippedGid },
            { type: 'GatherNode', gid: 11 },
            { type: '', gid: 13 },
            { type: 'Shrine', gid: 3 },
          ]),
        ],
      });

      expect(tiledMapsNodeTileIds([map], 'landmarks')).toEqual([1, 2]);
    });
  });

  describe('tiledTilesetForGid', () => {
    it('should pick the tileset with the highest firstgid at or below the gid', () => {
      const terrain = buildTileset({ firstgid: 1, name: 'terrain' });
      const objects = buildTileset({ firstgid: 426, name: 'objects' });
      const map = buildMap({ tilesets: [terrain, objects] });

      expect(tiledTilesetForGid(map, 10)).toBe(terrain);
      expect(tiledTilesetForGid(map, 430)).toBe(objects);
    });
  });

  describe('tiledTileSourceRect', () => {
    it('should wrap into the next row after the last column', () => {
      const tileset = buildTileset({ columns: 25 });

      expect(tiledTileSourceRect(tileset, 26)).toEqual({
        x: 0,
        y: 64,
        width: 64,
        height: 64,
      });
    });

    it('should account for margin and spacing', () => {
      const tileset = buildTileset({ margin: 2, spacing: 1 });

      expect(tiledTileSourceRect(tileset, 2)).toEqual({
        x: 2 + 65,
        y: 2,
        width: 64,
        height: 64,
      });
    });
  });

  describe('tiledObjectSpriteFrame', () => {
    it('returns the source rect for the object gid', () => {
      const tileset = buildTileset();
      const map = buildMap({ tilesets: [tileset] });
      const object: TiledObject = {
        id: 1,
        name: 'Forest Ruins',
        type: 'ExploreNode',
        gid: 26,
        x: 0,
        y: 0,
        width: 64,
        height: 64,
        visible: true,
      };

      expect(tiledObjectSpriteFrame(map, object)).toEqual({
        imagePath: 'mapdata/maptiles.png',
        imageWidth: 1600,
        imageHeight: 1088,
        x: 0,
        y: 64,
        width: 64,
        height: 64,
      });
    });

    it('masks off flip flags before resolving the tileset', () => {
      const tileset = buildTileset();
      const map = buildMap({ tilesets: [tileset] });
      const object: TiledObject = {
        id: 1,
        name: 'Forest Ruins',
        type: 'ExploreNode',
        gid: 1 | 0x80000000,
        x: 0,
        y: 0,
        width: 64,
        height: 64,
        visible: true,
      };

      expect(tiledObjectSpriteFrame(map, object)).toMatchObject({
        x: 0,
        y: 0,
      });
    });
  });

  describe('tiledLayerTileAt', () => {
    it('should return the gid at the given coordinates', () => {
      const layer: TiledLayer = {
        id: 1,
        name: 'World Tiles',
        type: 'tilelayer',
        visible: true,
        width: 2,
        height: 2,
        data: [1, 2, 3, 4],
      };

      expect(tiledLayerTileAt(layer, 1, 1)).toBe(4);
    });
  });
});

describe('tiledMapsTilesetImagePaths', () => {
  it('lists each tileset image once across maps, without the ../ prefix', () => {
    const terrain = buildTileset({ image: '../mapdata/terrain.png' });
    const trees = buildTileset({ image: '../mapdata/trees.png' });

    expect(
      tiledMapsTilesetImagePaths([
        buildMap({ tilesets: [terrain, trees] }),
        buildMap({ tilesets: [terrain] }),
      ]),
    ).toEqual(['mapdata/terrain.png', 'mapdata/trees.png']);
  });
});
