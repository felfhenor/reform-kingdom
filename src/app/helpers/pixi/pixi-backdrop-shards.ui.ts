import {
  BACKDROP_ASH_DEPTH,
  BACKDROP_PALETTES,
  BACKDROP_SMOKE_DEPTH,
  BACKDROP_SMOKE_SIZE_SCALE,
  BACKDROP_STAR_DEPTH,
} from '@helpers/config';
import { isMotionReduced } from '@helpers/engine/motion';
import { regionForMap } from '@helpers/lore/region-intro';
import { allMaps } from '@helpers/maps';
import {
  backdropColorShade,
  backdropFieldDrift,
  backdropHeatPulse,
  backdropShardFanIndices,
  backdropShardsGenerate,
  backdropShardState,
  backdropShardTileUvs,
  backdropShardWrap,
  backdropStarAlpha,
  backdropStarsGenerate,
} from '@helpers/pixi/pixi-backdrop-shards';
import { tiledMapHasGaps, tiledMapsNodeTileIds } from '@helpers/pixi/tiled-map';
import type {
  BackdropMoteMotion,
  BackdropPalette,
  BackdropShard,
  BackdropUpdate,
  CameraPosition,
  TiledMap,
} from '@interfaces';
import type { Texture } from 'pixi.js';
import {
  Container,
  FillGradient,
  Graphics,
  MeshSimple,
  RenderLayer,
} from 'pixi.js';

const MEMORY_TILESET_NAME = 'landmarks';

// Unit square, stretched to the viewport every frame.
function pixiBackdropBackgroundCreate(palette: BackdropPalette): Graphics {
  const [center, middle, edge] = palette.background;
  const gradient = new FillGradient({
    type: 'radial',
    center: { x: 0.48, y: 0.48 },
    innerRadius: 0,
    outerCenter: { x: 0.48, y: 0.48 },
    outerRadius: 0.85,
    colorStops: [
      { offset: 0, color: center },
      { offset: 0.5, color: middle },
      { offset: 1, color: edge },
    ],
    textureSpace: 'local',
  });
  return new Graphics().rect(0, 0, 1, 1).fill(gradient);
}

// Node art from every map, so any map's shards can recall places beyond it.
function pixiBackdropMemoryTextures(
  map: TiledMap,
  textures: Record<number, Texture>,
): Texture[] {
  const tileset = map.tilesets.find((t) => t.name === MEMORY_TILESET_NAME);
  if (!tileset) return [];

  const maps = [...allMaps().values()].map((entry) => entry.data as TiledMap);
  return tiledMapsNodeTileIds(maps, MEMORY_TILESET_NAME)
    .map((id) => textures[tileset.firstgid + id])
    .filter((texture): texture is Texture => !!texture);
}

// A mesh rather than a texture fill or mask: mesh uvs respect the tile's atlas frame and stay batched.
function pixiBackdropMemoryMeshCreate(
  shard: BackdropShard,
  points: number[],
  texture: Texture,
  tint: number,
): MeshSimple {
  const mesh = new MeshSimple({
    texture,
    vertices: new Float32Array(points),
    uvs: new Float32Array(backdropShardTileUvs(shard.vertices)),
    indices: new Uint32Array(backdropShardFanIndices(points.length / 2)),
  });
  // Sepia-tinted so the recalled place reads as faded, not as a live node.
  mesh.tint = tint;
  return mesh;
}

function pixiBackdropShardBodyCreate(
  shard: BackdropShard,
  palette: BackdropPalette,
  memoryTexture?: Texture,
): { body: Container; flare: Graphics; memory?: MeshSimple } {
  const points = shard.vertices.map((value) => value * shard.sizePx);
  const body = new Container();
  body.addChild(new Graphics().poly(points).fill(shard.color));

  const memory = memoryTexture
    ? pixiBackdropMemoryMeshCreate(
        shard,
        points,
        memoryTexture,
        palette.memoryTint,
      )
    : undefined;
  if (memory) body.addChild(memory);

  const edges = new Graphics()
    .poly(points)
    .stroke({ color: palette.edge, alpha: 0.1, width: 0.65 });
  if (shard.hasHighlightEdge) {
    edges
      .moveTo(points[0], points[1])
      .lineTo(points[2], points[3])
      .stroke({ color: palette.highlightEdge, alpha: 0.19, width: 0.8 });
  }
  const flare = new Graphics().poly(points).fill(palette.flare);
  flare.blendMode = 'add';
  body.addChild(edges, flare);
  return { body, flare, memory };
}

function pixiBackdropGlintCreate(
  shard: BackdropShard,
  color: number,
): Graphics | undefined {
  const reach = shard.glintReachPx;
  if (reach <= 0) return undefined;

  const waist = reach * 0.08;
  const glint = new Graphics()
    .poly([0, -reach, waist, 0, 0, reach, -waist, 0])
    .poly([-reach, 0, 0, -waist, reach, 0, 0, waist])
    .fill(color);
  glint.blendMode = 'add';
  return glint;
}

function pixiBackdropShardSpritesCreate(
  container: Container,
  seed: string,
  memories: Texture[],
  palette: BackdropPalette,
) {
  return backdropShardsGenerate(seed, palette).map((shard) => {
    const root = new Container();
    const memoryTexture =
      shard.memoryPick === undefined
        ? undefined
        : memories[Math.floor(shard.memoryPick * memories.length)];
    const { body, flare, memory } = pixiBackdropShardBodyCreate(
      shard,
      palette,
      memoryTexture,
    );
    // Squashing this frame along its rotated x-axis fakes the shard turning in depth about that axis.
    const tilt = new Container();
    tilt.rotation = shard.tumbleAxis;
    tilt.addChild(body);
    const glint = pixiBackdropGlintCreate(shard, palette.glint);
    root.addChild(tilt);
    if (glint) root.addChild(glint);
    container.addChild(root);
    return { shard, root, tilt, body, flare, memory, glint };
  });
}

function pixiBackdropStarSpritesCreate(
  container: Container,
  seed: string,
  count: number,
  color: number,
) {
  return backdropStarsGenerate(seed, count).map((star) => {
    const sprite = new Graphics().circle(0, 0, star.radiusPx).fill(color);
    container.addChild(sprite);
    return { star, sprite };
  });
}

// Stacked faint rings fake a soft edge without a blur filter.
function pixiBackdropSmokeSpritesCreate(
  container: Container,
  seed: string,
  palette: BackdropPalette,
) {
  return backdropStarsGenerate(`${seed}:smoke`, palette.smokeCount).map(
    (star) => {
      const radius = star.radiusPx * BACKDROP_SMOKE_SIZE_SCALE;
      const sprite = new Graphics();
      [1, 0.75, 0.5].forEach((ring) =>
        sprite.circle(0, 0, radius * ring).fill({
          color: palette.smoke,
          alpha: 0.035,
        }),
      );
      container.addChild(sprite);
      return { star, sprite };
    },
  );
}

function pixiBackdropMotesPlace(
  motes: ReturnType<typeof pixiBackdropStarSpritesCreate>,
  motion: BackdropMoteMotion,
  nowMs: number,
  cameraPx: CameraPosition,
  viewWidth: number,
  viewHeight: number,
): void {
  motes.forEach(({ star, sprite }) => {
    const fieldX = backdropFieldDrift(
      star.fieldX,
      star.radiusPx,
      nowMs,
      motion.driftX,
    );
    const fieldY = backdropFieldDrift(
      star.fieldY,
      star.radiusPx,
      nowMs,
      motion.driftY,
    );
    sprite.position.set(
      backdropShardWrap(fieldX, cameraPx.x, motion.depth, viewWidth),
      backdropShardWrap(fieldY, cameraPx.y, motion.depth, viewHeight),
    );
  });
}

// Undefined for maps with no tile gaps, since the backdrop would be fully covered there.
export function pixiBackdropShardsCreate(
  map: TiledMap,
  mapName: string,
  textures: Record<number, Texture>,
): { container: Container; update: BackdropUpdate } | undefined {
  if (!tiledMapHasGaps(map)) return undefined;

  const palette =
    BACKDROP_PALETTES[regionForMap(mapName)?.backdropTheme ?? 'Astral'];
  const seed = `${mapName}${palette.seedSuffix}`;
  const container = new Container();
  container.eventMode = 'none';
  // Its own render group, so backdrop changes never force a rebuild of the map's render instructions.
  container.isRenderGroup = true;
  const background = pixiBackdropBackgroundCreate(palette);
  container.addChild(background);
  const stars = pixiBackdropStarSpritesCreate(
    container,
    seed,
    palette.starCount,
    palette.star,
  );
  const smoke = pixiBackdropSmokeSpritesCreate(container, seed, palette);
  const ash = pixiBackdropStarSpritesCreate(
    container,
    `${seed}:ash`,
    palette.ashCount,
    palette.ash,
  );
  // Spike outlines aren't convex, so the fan-triangulated memory etching would tear across them.
  const memories =
    palette.shardShape === 'Facet'
      ? pixiBackdropMemoryTextures(map, textures)
      : [];
  const shards = pixiBackdropShardSpritesCreate(
    container,
    seed,
    memories,
    palette,
  );
  // All additive glows draw last as one batch instead of breaking the batch twice per shard.
  const glowLayer = new RenderLayer();
  container.addChild(glowLayer);
  shards.forEach(({ flare, glint }) =>
    glowLayer.attach(...(glint ? [flare, glint] : [flare])),
  );

  const update: BackdropUpdate = (nowMs, cameraPx, viewWidth, viewHeight) => {
    const isReduced = isMotionReduced();
    // Reduced motion moves every layer rigidly with the map, so nothing slides at its own speed.
    const depthFor = (depth: number) => (isReduced ? 1 : depth);
    const motionMs = isReduced ? 0 : nowMs;
    const themeMs = nowMs * palette.tempo;
    background.scale.set(viewWidth, viewHeight);
    background.tint = backdropColorShade(
      0xffffff,
      backdropHeatPulse(
        nowMs,
        palette.heatPulsePeriodMs,
        palette.heatPulseDepth,
      ),
    );

    const place = (
      motes: ReturnType<typeof pixiBackdropStarSpritesCreate>,
      motion: BackdropMoteMotion,
    ) =>
      pixiBackdropMotesPlace(
        motes,
        { ...motion, depth: depthFor(motion.depth) },
        motionMs,
        cameraPx,
        viewWidth,
        viewHeight,
      );
    place(stars, {
      driftX: 0,
      driftY: -palette.starRisePerMs,
      depth: BACKDROP_STAR_DEPTH,
    });
    place(ash, {
      driftX: 0,
      driftY: palette.ashFallPerMs,
      depth: BACKDROP_ASH_DEPTH,
    });
    place(smoke, {
      driftX: palette.smokeDriftPerMs,
      driftY: 0,
      depth: BACKDROP_SMOKE_DEPTH,
    });
    [...stars, ...ash].forEach(({ star, sprite }) => {
      sprite.alpha = backdropStarAlpha(star, themeMs);
    });

    shards.forEach(({ shard, root, tilt, body, flare, memory, glint }) => {
      const state = backdropShardState(shard, themeMs, isReduced);
      const depth = depthFor(shard.depth);
      root.position.set(
        backdropShardWrap(shard.fieldX, cameraPx.x, depth, viewWidth) +
          state.offsetX,
        backdropShardWrap(shard.fieldY, cameraPx.y, depth, viewHeight) +
          state.offsetY,
      );
      tilt.scale.set(state.facing * state.scale, state.scale);
      body.rotation = state.rotation - shard.tumbleAxis;
      body.alpha = state.alpha;
      body.tint = backdropColorShade(0xffffff, state.light);
      // The memory is etched on the front face only; alpha rather than visible avoids a render-group rebuild per flip.
      if (memory) memory.alpha = state.facing > 0 ? 0.85 : 0;
      flare.alpha = state.shimmer * palette.flareAlpha;
      if (glint) {
        glint.alpha = state.glint * palette.glintAlpha;
        glint.scale.set(state.glintScale);
      }
    });
  };

  return { container, update };
}
