import { ffCssColorVar } from '@felfhenor/ui/core';
import {
  INDICATOR_PROGRESS_BAR_HEIGHT,
  INDICATOR_PROGRESS_BAR_OFFSET_Y,
  NODE_STATUS_ICON_RADIUS,
} from '@helpers/config';
import { uiTextFontFamily, uiTextLetterSpacing } from '@helpers/engine/font.ui';
import { isMotionReduced } from '@helpers/engine/motion';
import type {
  DifficultyTier,
  WorldNodeInteractionKind,
  WorldNodeLabelInfo,
  WorldNodeProgressKind,
  WorldNodeStatusBadge,
} from '@interfaces';
import { clamp } from 'es-toolkit/compat';
import type { ColorSource, Texture } from 'pixi.js';
import { AnimatedSprite, Container, Graphics, Text } from 'pixi.js';

// Leveled kinds normally take their difficulty color; every hue here avoids the red-to-grey difficulty scale.
const NODE_LABEL_COLOR_BY_KIND: Record<WorldNodeInteractionKind, number> = {
  Gather: 0xf8fafc,
  Explore: 0xf8fafc,
  ExploreRandom: 0xf8fafc,
  Trade: 0xa78bfa,
  Travel: 0x60a5fa,
  Shrine: 0x22d3ee,
  Outpost: 0xe879f9,
  Trainer: 0x818cf8,
  Exchange: 0xf8fafc,
  Choice: 0xf8fafc,
  Gate: 0x60a5fa,
};

const PROGRESS_BAR_COLOR_BY_KIND: Record<WorldNodeProgressKind, number> = {
  Gather: 0x38bdf8,
  Explore: 0xf8fafc,
};

export function pixiIndicatorPlayerAtLocationCreate(tileSize: number): {
  graphics: Graphics;
  ticker: () => void;
} {
  const graphics = new Graphics()
    .rect(0, 0, tileSize, tileSize)
    .fill(0xffffff)
    .rect(2, 2, tileSize - 4, tileSize - 4)
    .cut();

  graphics.cullable = true;

  let alpha = 1;
  let direction = -1;
  let lastTime = performance.now();
  const animationSpeed = 0.002;

  const ticker = () => {
    const now = performance.now();
    const deltaTime = now - lastTime;
    lastTime = now;

    if (isMotionReduced()) {
      graphics.alpha = 0.8;
      return;
    }

    alpha += direction * animationSpeed * deltaTime;
    if (alpha <= 0.4) direction = 1;
    if (alpha >= 0.8) direction = -1;

    alpha = clamp(alpha, 0.4, 0.8);
    graphics.alpha = alpha;
  };

  return { graphics, ticker };
}

// Renders the lead hero's walk-cycle (self-animates via Ticker.shared); falls back to a plain circle if no frames resolved.
export function pixiIndicatorPlayerSpriteCreate(
  tileSize: number,
  frameTextures: Texture[],
): AnimatedSprite | Graphics {
  if (frameTextures.length === 0) {
    const graphics = new Graphics()
      .circle(tileSize / 2, tileSize / 2, tileSize / 3)
      .fill(0x3b82f6);

    graphics.cullable = true;
    return graphics;
  }

  const sprite = new AnimatedSprite({
    textures: frameTextures,
    animationSpeed: 0.2,
    autoPlay: true,
  });

  sprite.anchor.set(0.5, 0.5);
  sprite.x = tileSize / 2;
  sprite.y = tileSize / 2;
  sprite.width = tileSize;
  sprite.height = tileSize;
  sprite.cullable = true;

  return sprite;
}

// The float-above offset lives in the transform, so scaling the fill doesn't drag it sideways.
export function pixiIndicatorProgressBarCreate(
  tileSize: number,
  kind: WorldNodeProgressKind,
): {
  container: Container;
  update: (fraction: number) => void;
} {
  const barWidth = tileSize * 0.8;
  const offsetX = (tileSize - barWidth) / 2;

  const container = new Container();
  container.cullable = true;
  container.visible = false;

  const background = new Graphics()
    .rect(0, 0, barWidth, INDICATOR_PROGRESS_BAR_HEIGHT)
    .fill(0x000000);
  background.alpha = 0.6;
  background.x = offsetX;
  background.y = INDICATOR_PROGRESS_BAR_OFFSET_Y;

  const fill = new Graphics()
    .rect(0, 0, barWidth, INDICATOR_PROGRESS_BAR_HEIGHT)
    .fill(PROGRESS_BAR_COLOR_BY_KIND[kind]);
  fill.x = offsetX;
  fill.y = INDICATOR_PROGRESS_BAR_OFFSET_Y;

  container.addChild(background, fill);

  const update = (fraction: number) => {
    fill.scale.x = clamp(fraction, 0, 1);
  };

  return { container, update };
}

// Always visible (not just on hover/selection) so players can spot interactable nodes at a glance.
export function pixiIndicatorNodeLabelCreate(info: WorldNodeLabelInfo): Text {
  const label = new Text({
    text: info.text,
    style: {
      fontSize: 12,
      fontFamily: uiTextFontFamily(),
      fontWeight: 'bold',
      align: 'center',
      fill: pixiNodeLabelColor(info),
      stroke: { color: 0x000000, width: 3 },
      letterSpacing: uiTextLetterSpacing(),
    },
  });

  label.anchor.set(0.5, 1);
  label.cullable = true;

  return label;
}

export function pixiNodeLabelColor(info: WorldNodeLabelInfo): ColorSource {
  return info.difficulty
    ? pixiDifficultyColor(info.difficulty)
    : NODE_LABEL_COLOR_BY_KIND[info.kind];
}

function pixiDifficultyColor(tier: DifficultyTier): string {
  return ffCssColorVar(`--difficulty-${tier.toLowerCase()}`);
}

// Small status badge for the bottom-right corner of a node's sprite. Position is set
// by the caller (depends on the node's own object width/height, not a fixed tile size).
export function pixiIndicatorNodeStatusCreate(): Graphics {
  const graphics = new Graphics();
  graphics.cullable = true;
  return graphics;
}

export function pixiIndicatorNodeStatusUpdate(
  graphics: Graphics,
  badge?: WorldNodeStatusBadge,
): void {
  graphics.clear();
  if (badge === 'Developed') {
    pixiDrawStatusStar(graphics);
    return;
  }

  if (badge) pixiDrawStatusCircle(graphics, badge === 'Beaten');
}

function pixiDrawStatusStar(graphics: Graphics): void {
  graphics
    .star(0, 0, 5, NODE_STATUS_ICON_RADIUS)
    .fill(ffCssColorVar('--node-status-developed'))
    .stroke({ width: 1.5, color: 0x000000 });
}

function pixiDrawStatusCircle(graphics: Graphics, beaten: boolean): void {
  const radius = NODE_STATUS_ICON_RADIUS;
  const mark = radius * 0.45;

  graphics
    .circle(0, 0, radius)
    .fill(
      ffCssColorVar(
        beaten ? '--node-status-beaten' : '--node-status-not-beaten',
      ),
    )
    .stroke({ width: 1.5, color: 0x000000 });

  if (beaten) {
    graphics
      .moveTo(-mark, 0)
      .lineTo(-mark * 0.2, mark * 0.8)
      .lineTo(mark, -mark * 0.6)
      .stroke({ width: 2, color: 0xffffff });
    return;
  }

  graphics
    .moveTo(-mark, -mark)
    .lineTo(mark, mark)
    .moveTo(mark, -mark)
    .lineTo(-mark, mark)
    .stroke({ width: 2, color: 0xffffff });
}

export function pixiIndicatorNodeSelectionCreate(tileSize: number): Graphics {
  const graphics = new Graphics()
    .rect(1, 1, tileSize - 2, tileSize - 2)
    .stroke({
      width: 3,
      color: 0xfbbf24,
      alignment: 0.5,
    });

  graphics.cullable = true;
  graphics.visible = false;

  return graphics;
}

// Corner brackets around a tile, so the controller cursor reads apart from the solid selection box.
export function pixiIndicatorMapCursorCreate(tileSize: number): Graphics {
  const arm = Math.round(tileSize / 3);
  const lo = -3;
  const hi = tileSize + 3;
  const graphics = new Graphics()
    .moveTo(lo, lo + arm)
    .lineTo(lo, lo)
    .lineTo(lo + arm, lo)
    .moveTo(hi - arm, lo)
    .lineTo(hi, lo)
    .lineTo(hi, lo + arm)
    .moveTo(hi, hi - arm)
    .lineTo(hi, hi)
    .lineTo(hi - arm, hi)
    .moveTo(lo + arm, hi)
    .lineTo(lo, hi)
    .lineTo(lo, hi - arm)
    .stroke({ width: 3, color: 0xffffff, alignment: 0.5 });

  graphics.visible = false;
  return graphics;
}
