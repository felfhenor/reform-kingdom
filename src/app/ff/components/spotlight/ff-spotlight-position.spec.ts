import { ffSpotlightCalloutPosition } from '@ff/components/spotlight/ff-spotlight-position';
import { describe, expect, it } from 'vitest';

const rect = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  }) as DOMRect;

describe('ffSpotlightCalloutPosition', () => {
  it('is undefined (centered) without a target', () => {
    expect(ffSpotlightCalloutPosition(undefined, 1000, 800)).toBeUndefined();
  });

  it('sits below the target when there is room', () => {
    expect(
      ffSpotlightCalloutPosition(rect(100, 100, 50, 50), 1000, 800),
    ).toEqual({ top: 162, left: 100 });
  });

  it('sits above the target near the bottom edge', () => {
    expect(
      ffSpotlightCalloutPosition(rect(100, 700, 50, 50), 1000, 800),
    ).toEqual({ top: 528, left: 100 });
  });

  it('never goes above the top gap', () => {
    expect(
      ffSpotlightCalloutPosition(rect(100, 50, 50, 700), 1000, 800)?.top,
    ).toBe(12);
  });

  it('clamps horizontally inside the viewport', () => {
    expect(
      ffSpotlightCalloutPosition(rect(900, 100, 50, 50), 1000, 800)?.left,
    ).toBe(668);
    expect(
      ffSpotlightCalloutPosition(rect(0, 100, 50, 50), 1000, 800)?.left,
    ).toBe(12);
  });
});
