import {
  NODE_REVEAL_COLOR,
  NODE_REVEAL_RING_RADIUS_TILES,
} from '@helpers/config';
import { isMotionReduced } from '@helpers/engine/motion';
import { pixiNodeSprite } from '@helpers/pixi/pixi-map-render';
import { nodeRevealState } from '@helpers/pixi/pixi-node-reveal';
import type { Container } from 'pixi.js';
import { Graphics } from 'pixi.js';

// Scales only the node's sprite so labels/status icons don't bounce with it; a node already on screen skips the pop.
export function pixiNodeRevealCreate(
  wrapper: Container,
  tileSize: number,
  color = NODE_REVEAL_COLOR,
  popsIn = true,
): (elapsedMs: number) => boolean {
  const sprite = pixiNodeSprite(wrapper);
  if (!sprite) return () => false;
  const baseScale = { x: sprite.scale.x, y: sprite.scale.y };

  const ring = new Graphics()
    .circle(0, 0, tileSize * NODE_REVEAL_RING_RADIUS_TILES)
    .fill({ color, alpha: 0.25 })
    .stroke({ color, width: 3 });
  ring.position.copyFrom(sprite.position);
  wrapper.addChildAt(ring, 0);

  return (elapsedMs) => {
    const state = nodeRevealState(elapsedMs);
    if (!state) {
      if (popsIn) sprite.scale.set(baseScale.x, baseScale.y);
      ring.destroy();
      return false;
    }

    // Reduced motion keeps the ring as a fading highlight but drops the bounce and growth.
    const isReduced = isMotionReduced();
    const scale = isReduced ? 1 : state.scale;
    if (popsIn) sprite.scale.set(baseScale.x * scale, baseScale.y * scale);
    ring.scale.set(isReduced ? 1 : state.ringScale);
    ring.alpha = state.ringAlpha;
    return true;
  };
}
