import { NODE_ANIMATION_CYCLE_MS } from '@helpers/config';
import { isMotionReduced } from '@helpers/engine/motion';
import {
  pixiNodeSprite,
  tiledGidOrientationRead,
} from '@helpers/pixi/pixi-map-render';
import { nodeAnimationFrameIndex } from '@helpers/pixi/pixi-node-animation';
import { isWorldNodeTileReplaced } from '@helpers/world-node/world-node-content.ui';
import {
  isWorldNodeForgotten,
  worldNodeByName,
  worldNodeDisplayContent,
} from '@helpers/world-node/world-nodes';
import type { PixiNodeAnimationUpdate } from '@interfaces';
import { range } from 'es-toolkit/compat';
import type { Container, Sprite, Texture } from 'pixi.js';

function pixiNodeAnimationCreate(
  nodeName: string,
  wrapper: Container,
  textures: Record<number, Texture>,
): PixiNodeAnimationUpdate | undefined {
  const entry = worldNodeByName(nodeName);
  const frames = entry ? (worldNodeDisplayContent(entry)?.frames ?? 0) : 0;
  const sprite = pixiNodeSprite(wrapper);
  if (!entry?.nodeData.gid || !sprite || frames < 2) return undefined;
  if (isWorldNodeTileReplaced(entry)) return undefined;

  const firstGid = tiledGidOrientationRead(entry.nodeData.gid).gid;
  const frameTextures = range(frames)
    .map((offset) => textures[firstGid + offset])
    .filter((texture) => !!texture);

  return pixiSpriteAnimationCreate(
    sprite,
    frameTextures,
    NODE_ANIMATION_CYCLE_MS,
    () => isWorldNodeForgotten(entry),
  );
}

export function pixiSpriteAnimationCreate(
  sprite: Sprite,
  frameTextures: Texture[],
  cycleMs: number,
  isStill: () => boolean = () => false,
): PixiNodeAnimationUpdate {
  const phase = Math.random();

  return (nowMs) => {
    const index =
      isMotionReduced() || isStill()
        ? 0
        : nodeAnimationFrameIndex(nowMs, frameTextures.length, phase, cycleMs);
    sprite.texture = frameTextures[index];
  };
}

export function pixiNodeAnimationsCreate(
  nodeWrappers: Map<string, Container>,
  textures: Record<number, Texture>,
): PixiNodeAnimationUpdate[] {
  return [...nodeWrappers].flatMap(([nodeName, wrapper]) => {
    const update = pixiNodeAnimationCreate(nodeName, wrapper, textures);
    return update ? [update] : [];
  });
}
