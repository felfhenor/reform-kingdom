import {
  GATHER_VFX_FLOAT_DISTANCE,
  GATHER_VFX_LIFETIME_MS,
  GATHER_VFX_POP_MS,
} from '@helpers/config';
import { gatherVfxFloatState } from '@helpers/pixi/pixi-floating-text';
import { describe, expect, it } from 'vitest';

describe('gatherVfxFloatState', () => {
  it('is partially faded and drifted upward mid-lifetime', () => {
    const state = gatherVfxFloatState(GATHER_VFX_LIFETIME_MS / 2);

    expect(state?.alpha).toBeCloseTo(0.5, 5);
    expect(state?.offsetY).toBeCloseTo(-GATHER_VFX_FLOAT_DISTANCE / 2, 5);
  });

  it('returns undefined once the lifetime has fully elapsed', () => {
    expect(gatherVfxFloatState(GATHER_VFX_LIFETIME_MS)).toBeUndefined();
    expect(gatherVfxFloatState(GATHER_VFX_LIFETIME_MS * 5)).toBeUndefined();
  });

  it('holds full opacity through the hold fraction, then fades', () => {
    expect(gatherVfxFloatState(500, 1000, 0.5)?.alpha).toBe(1);
    expect(gatherVfxFloatState(750, 1000, 0.5)?.alpha).toBeCloseTo(0.5, 5);
    expect(gatherVfxFloatState(1000, 1000, 0.5)).toBeUndefined();
  });

  it('pops in from nothing, overshoots, then settles at full size', () => {
    const peak = Math.max(
      ...[0.6, 0.7, 0.8].map(
        (f) => gatherVfxFloatState(GATHER_VFX_POP_MS * f)?.scale ?? 0,
      ),
    );

    expect(gatherVfxFloatState(0)?.scale).toBeCloseTo(0, 5);
    expect(peak).toBeGreaterThan(1);
    expect(gatherVfxFloatState(GATHER_VFX_POP_MS)?.scale).toBeCloseTo(1, 5);
    expect(
      gatherVfxFloatState((GATHER_VFX_POP_MS + GATHER_VFX_LIFETIME_MS) / 2)
        ?.scale,
    ).toBeCloseTo(1, 5);
  });
});
