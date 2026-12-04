import { NODE_ANIMATION_CYCLE_MS } from '@helpers/config';

// phase in [0, 1) shifts where in the loop this node starts.
export function nodeAnimationFrameIndex(
  nowMs: number,
  frameCount: number,
  phase: number,
  cycleMs = NODE_ANIMATION_CYCLE_MS,
): number {
  const cycles = nowMs / cycleMs + phase;
  return Math.floor((cycles - Math.floor(cycles)) * frameCount);
}
