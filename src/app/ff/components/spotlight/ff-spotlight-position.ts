import type { FFSpotlightCalloutPosition } from '@ff/interfaces/ff-ui';
import { clamp } from 'es-toolkit/compat';

const CALLOUT_WIDTH = 320;
const CALLOUT_HEIGHT_ESTIMATE = 160;
const CALLOUT_GAP = 12;

// Below the target when it fits, else above; undefined means centered.
export function ffSpotlightCalloutPosition(
  rect: DOMRect | undefined,
  viewportWidth: number,
  viewportHeight: number,
): FFSpotlightCalloutPosition | undefined {
  if (!rect) return undefined;

  const spaceBelow = viewportHeight - rect.bottom;
  const top =
    spaceBelow > CALLOUT_HEIGHT_ESTIMATE + CALLOUT_GAP
      ? rect.bottom + CALLOUT_GAP
      : Math.max(rect.top - CALLOUT_HEIGHT_ESTIMATE - CALLOUT_GAP, CALLOUT_GAP);
  const left = clamp(
    rect.left,
    CALLOUT_GAP,
    viewportWidth - CALLOUT_WIDTH - CALLOUT_GAP,
  );

  return { top, left };
}
