import type { ContentType } from '@interfaces/identifiable';

export type GameMap = {
  name: string;
  data: unknown;
};

export type TiledTileset = {
  firstgid: number;
  name: string;
  image: string;
  imagewidth: number;
  imageheight: number;
  columns: number;
  tilewidth: number;
  tileheight: number;
  margin: number;
  spacing: number;
  tilecount: number;
};

export type TiledObject = {
  id: number;
  name: string;
  type: string;
  gid?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  visible: boolean;
  properties?: Array<{ name: string; type: string; value: unknown }>;
};

export const WORLD_NODE_TYPES = [
  'Kingdom',
  'NonPlayerKingdom',
  'CaravanNode',
  'ExploreNode',
  'ExploreRandomNode',
  'GatherNode',
  'Shrine',
  'Outpost',
  'Trainer',
  'ExchangeNode',
  'TeleportNode',
  'CollectibleGate',
  'RandomEvent',
] as const;

export type WorldNodeType = (typeof WORLD_NODE_TYPES)[number];

// Listed comma-separated in a RandomEvent object's `tags` Tiled property.
export const HAPPENING_SLOT_TAGS = [
  'OnRoad',
  'OffRoad',
  'Blocker',
  'NearWater',
  'NearSettlement',
  'Remote',
] as const;

export type HappeningSlotTag = (typeof HAPPENING_SLOT_TAGS)[number];

// nodeoverride is left out on purpose: it backs Kingdom and TeleportNode alike.
export const WORLD_NODE_TYPE_BY_CONTENT_TYPE = {
  encounter: 'ExploreNode',
  encounterrandom: 'ExploreRandomNode',
  gathering: 'GatherNode',
  caravan: 'CaravanNode',
  shrine: 'Shrine',
  outpost: 'Outpost',
  trainer: 'Trainer',
  exchangenode: 'ExchangeNode',
  town: 'NonPlayerKingdom',
  collectiblegate: 'CollectibleGate',
} as const satisfies Partial<Record<ContentType, WorldNodeType>>;

export type KingdomObject = TiledObject & { type: 'Kingdom' };
export type NonPlayerKingdomObject = TiledObject & {
  type: 'NonPlayerKingdom';
};
export type CaravanNodeObject = TiledObject & { type: 'CaravanNode' };
export type ExploreNodeObject = TiledObject & { type: 'ExploreNode' };
export type ExploreRandomNodeObject = TiledObject & {
  type: 'ExploreRandomNode';
};
export type GatherNodeObject = TiledObject & { type: 'GatherNode' };
export type ShrineNodeObject = TiledObject & { type: 'Shrine' };
export type OutpostNodeObject = TiledObject & { type: 'Outpost' };
export type TrainerNodeObject = TiledObject & { type: 'Trainer' };
export type ExchangeNodeObject = TiledObject & { type: 'ExchangeNode' };
export type CollectibleGateObject = TiledObject & { type: 'CollectibleGate' };

export type TeleportNodeProperty =
  | { name: 'tag'; type: 'string'; value: string }
  | { name: 'toTag'; type: 'string'; value: string };

export type TeleportNodeObject = TiledObject & {
  type: 'TeleportNode';
  properties: TeleportNodeProperty[];
};

export type WorldNodeObject =
  | KingdomObject
  | NonPlayerKingdomObject
  | CaravanNodeObject
  | ExploreNodeObject
  | ExploreRandomNodeObject
  | GatherNodeObject
  | ShrineNodeObject
  | OutpostNodeObject
  | TrainerNodeObject
  | ExchangeNodeObject
  | TeleportNodeObject
  | CollectibleGateObject;

export type TiledObjectSpriteFrame = {
  imagePath: string;
  imageWidth: number;
  imageHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type TiledLayer = {
  id: number;
  name: string;
  type: 'tilelayer' | 'objectgroup';
  visible: boolean;
  width?: number;
  height?: number;
  data?: number[];
  objects?: TiledObject[];
  layers?: TiledLayer[];
};

export type TiledMap = {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayer[];
  tilesets: TiledTileset[];
};

export type PixiNodeClickHandler = (
  object: TiledObject,
  clickCount: number,
) => void;
