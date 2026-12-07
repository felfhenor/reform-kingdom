import {
  cameraBoundsCalculate,
  cameraOffsetFromDrag,
  cameraPositionCalculate,
  tileToScreenPosition,
  viewportTilesCalculate,
} from '@helpers/pixi/pixi-camera';
import { describe, expect, it } from 'vitest';

describe('cameraBoundsCalculate', () => {
  it.each([
    [
      'should extend half a tile past each edge when the map exceeds the viewport',
      {
        viewport: 10,
        map: 50,
        bounds: { minX: -0.5, maxX: 39.5, minY: -0.5, maxY: 39.5 },
      },
    ],
    [
      'should pin the camera to zero when the map fits entirely in the viewport',
      {
        viewport: 20,
        map: 10,
        bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
      },
    ],
  ])('%s', (_title, { viewport, map, bounds }) => {
    expect(cameraBoundsCalculate(viewport, viewport, map, map)).toEqual(bounds);
  });
});

describe('cameraPositionCalculate', () => {
  const largeMapBounds = cameraBoundsCalculate(10, 10, 50, 50);

  it('should center the camera on the player away from any edge', () => {
    expect(cameraPositionCalculate(24, 24, 10, 10, largeMapBounds)).toEqual({
      x: 19,
      y: 19,
    });
  });

  it('should clamp half a tile past either edge when the player is near it', () => {
    expect(cameraPositionCalculate(1, 1, 10, 10, largeMapBounds)).toEqual({
      x: -0.5,
      y: -0.5,
    });
    expect(cameraPositionCalculate(49, 49, 10, 10, largeMapBounds)).toEqual({
      x: 39.5,
      y: 39.5,
    });
  });
});

describe('viewportTilesCalculate', () => {
  it('should shrink the visible tile count as zoom increases', () => {
    expect(viewportTilesCalculate(320, 320, 2, 32, 32)).toEqual({
      widthTiles: 5,
      heightTiles: 5,
    });
  });
});

describe('cameraOffsetFromDrag', () => {
  const base = { x: 19, y: 19 };
  const bounds = { minX: -0.5, maxX: 39.5, minY: -0.5, maxY: 39.5 };

  it.each([
    [
      'should move the offset opposite the drag direction, in tiles',
      {
        offset: { x: 0, y: 0 },
        dx: 32,
        dy: 16,
        expected: { x: -1, y: -0.5 },
      },
    ],
    [
      'should accumulate onto an existing offset',
      {
        offset: { x: -1, y: 2 },
        dx: -32,
        dy: 0,
        expected: { x: 0, y: 2 },
      },
    ],
  ])('%s', (_title, { offset, dx, dy, expected }) => {
    expect(cameraOffsetFromDrag(offset, dx, dy, 32, 32, base, bounds)).toEqual(
      expected,
    );
  });

  it('should clamp so the base plus offset stays within the map bounds', () => {
    expect(
      cameraOffsetFromDrag({ x: 0, y: 0 }, -100000, 0, 32, 32, base, bounds),
    ).toEqual({ x: bounds.maxX - base.x, y: 0 });
    expect(
      cameraOffsetFromDrag({ x: 0, y: 0 }, 100000, 0, 32, 32, base, bounds),
    ).toEqual({ x: bounds.minX - base.x, y: 0 });
  });
});

describe('tileToScreenPosition', () => {
  it('centers the tile at the camera origin, offset by half a tile', () => {
    expect(tileToScreenPosition(0, 0, { x: 0, y: 0 }, 32, 32)).toEqual({
      x: -16,
      y: -16,
    });
  });

  it('offsets by the distance from the camera, in pixels', () => {
    const atOrigin = tileToScreenPosition(5, 3, { x: 0, y: 0 }, 32, 48);
    const moved = tileToScreenPosition(5, 3, { x: 2, y: 1 }, 32, 48);

    expect(atOrigin.x - moved.x).toBe(2 * 32);
    expect(atOrigin.y - moved.y).toBe(1 * 48);
  });

  it('rounds to whole pixels to avoid subpixel tearing', () => {
    const position = tileToScreenPosition(1.4, 2.6, { x: 0, y: 0 }, 32, 32);

    expect(Number.isInteger(position.x)).toBe(true);
    expect(Number.isInteger(position.y)).toBe(true);
  });
});
