import type { CurrentLocation } from '@interfaces/state-game';
import type { TravelStep } from '@interfaces/travel';

export type PixiAppConfig = {
  width: number;
  height: number;
  backgroundAlpha?: number;
  antialias?: boolean;
};

export type MapCoordinates = {
  tileX: number;
  tileY: number;
  // Where a Tiled tile object on this tile sits: objects anchor at their bottom-left corner.
  patchX: number;
  patchY: number;
};

export type MapCoordinatesAnchor = {
  x: number;
  y: number;
  flipX: boolean;
  flipY: boolean;
};

export type CameraPosition = {
  x: number;
  y: number;
};

// Omitting the target recenters on the party.
export type WorldCameraRequest = {
  target?: CameraPosition;
};

export type WorldNodePulseRequest = {
  nodeName: string;
};

// A node the controller map cursor can land on, in tile coordinates.
export type MapCursorNode = {
  name: string;
  x: number;
  y: number;
  // Undiscovered secrets only catch a cursor that's right on them, so the reticle can't give them away.
  reachTiles?: number;
};

export type CameraBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

export type ViewportTiles = {
  widthTiles: number;
  heightTiles: number;
};

export type TiledObjectOrientation = {
  gid: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
};

// Tracks a single map-token's eased visual position toward a tick-driven
// logical location - shared shape for the party's own token and each
// worker's token.
export type TravelGlideCursor = {
  origin: CurrentLocation;
  path: TravelStep[];
  progressTicks: number;
};

export type TravelGlideState = {
  visual: CurrentLocation;
  cursor: TravelGlideCursor;
  lastFrameTime: number;
  correction: { x: number; y: number };
  correctionStartTime: number;
};

// Buffered so trailing party members can render a delayed copy of the leader's path instead of tracking their own travel state.
export type PartyPositionSample = {
  time: number;
  position: CurrentLocation;
};

// Low-poly shard floating behind maps that leave tile gaps; field positions are fractions of the wrap field.
export type BackdropShard = {
  fieldX: number;
  fieldY: number;
  depth: number;
  sizePx: number;
  vertices: number[];
  color: number;
  alpha: number;
  hasHighlightEdge: boolean;
  // 0 for shards that never glint.
  glintReachPx: number;
  periodMs: number;
  phaseMs: number;
  tumbleAxis: number;
  tumblePhase: number;
  tumbleSpeedPerMs: number;
  shimmerPhase: number;
  floatPhaseX: number;
  floatPhaseY: number;
  floatSpeedX: number;
  floatSpeedY: number;
  floatAmplitudeX: number;
  floatAmplitudeY: number;
  wobbleAmplitude: number;
  // Set on "memory" shards: picks which landmark tile is etched into the shard, as a fraction of the available tiles.
  memoryPick?: number;
};

export type BackdropShardState = {
  offsetX: number;
  offsetY: number;
  rotation: number;
  // cos of the turn angle about the shard's tumble axis; negative while its back face is showing.
  facing: number;
  light: number;
  alpha: number;
  scale: number;
  shimmer: number;
  glint: number;
  glintScale: number;
};

export type BackdropUpdate = (
  nowMs: number,
  cameraPx: CameraPosition,
  viewWidth: number,
  viewHeight: number,
) => void;

export type BackdropTheme = 'Astral' | 'Infernal';

export type BackdropShardShape = 'Facet' | 'Spike';

export type BackdropPalette = {
  // Appended to the map name, so a theme rolls its own layout.
  seedSuffix: string;
  // Scales the clock for flares, shimmer, tumbling and twinkle; below 1 slows them.
  tempo: number;
  flareAlpha: number;
  glintAlpha: number;
  // Radial gradient stops: center, middle, edge.
  background: [number, number, number];
  // How far the background dims at the low point of its pulse; 0 holds it steady.
  heatPulseDepth: number;
  heatPulsePeriodMs: number;
  shardShape: BackdropShardShape;
  shardCount: number;
  shardSizeScale: number;
  shardColors: ReadonlyArray<number>;
  edge: number;
  highlightEdge: number;
  flare: number;
  glint: number;
  memoryTint: number;
  star: number;
  starCount: number;
  // View heights per ms per px of star radius; 0 keeps stars in place.
  starRisePerMs: number;
  ash: number;
  ashCount: number;
  ashFallPerMs: number;
  smoke: number;
  smokeCount: number;
  // View widths per ms per px of wisp radius.
  smokeDriftPerMs: number;
};

// Drift is in field fractions per ms per px of mote radius.
export type BackdropMoteMotion = {
  driftX: number;
  driftY: number;
  depth: number;
};

export type BackdropStar = {
  fieldX: number;
  fieldY: number;
  radiusPx: number;
  phase: number;
};

export type PixiNodeAnimationUpdate = (nowMs: number) => void;

// x/y are fractions of the node's tile; y counts up from its bottom edge.
export type NodeSparkleMoteState = {
  x: number;
  y: number;
  alpha: number;
};
