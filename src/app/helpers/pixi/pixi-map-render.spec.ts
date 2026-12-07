import { tiledGidOrientationRead } from '@helpers/pixi/pixi-map-render';
import { describe, expect, it } from 'vitest';

const HALF_PI = Math.PI / 2;
const H = 0x80000000;
const V = 0x40000000;
const D = 0x20000000;

describe('tiledGidOrientationRead', () => {
  it.each([
    [
      'returns the gid unchanged with no flip flags set',
      { flags: 0, rotation: 0, scaleX: 1, scaleY: 1 },
    ],
    [
      'handles horizontal flip alone',
      { flags: H, rotation: 0, scaleX: -1, scaleY: 1 },
    ],
    [
      'handles vertical flip alone',
      { flags: V, rotation: 0, scaleX: 1, scaleY: -1 },
    ],
    [
      'handles diagonal flip alone',
      { flags: D, rotation: HALF_PI, scaleX: 1, scaleY: -1 },
    ],
    [
      'handles horizontal + vertical flip (180 degree rotation)',
      { flags: H | V, rotation: 0, scaleX: -1, scaleY: -1 },
    ],
    [
      'handles horizontal + diagonal flip',
      { flags: H | D, rotation: HALF_PI, scaleX: 1, scaleY: 1 },
    ],
    [
      'handles vertical + diagonal flip',
      { flags: V | D, rotation: HALF_PI, scaleX: -1, scaleY: -1 },
    ],
    [
      'handles horizontal + vertical + diagonal flip',
      { flags: H | V | D, rotation: HALF_PI, scaleX: -1, scaleY: 1 },
    ],
  ])('%s', (_title, { flags, rotation, scaleX, scaleY }) => {
    expect(tiledGidOrientationRead(flags | 57)).toEqual({
      gid: 57,
      rotation,
      scaleX,
      scaleY,
    });
  });
});
