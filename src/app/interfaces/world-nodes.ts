import type { AtlasedImage } from '@interfaces/artable';
import type { CollectibleId } from '@interfaces/content-collectible';
import type { GatheringContent } from '@interfaces/content-gathering';
import type { OutpostContent } from '@interfaces/content-outpost';
import type { ShrineContent } from '@interfaces/content-shrine';
import type { CostItem } from '@interfaces/cost';
import type { DifficultyTier } from '@interfaces/difficulty-tier';
import type { RewardIdentity } from '@interfaces/droppable';
import type { IsContentItem } from '@interfaces/identifiable';
import type { HasNodeBackground } from '@interfaces/node-background';
import type { TiledObject } from '@interfaces/tiled-map';
import type { HasPostFel } from '@interfaces/traits';

export type WorldNodeHideable = {
  // When true, name/level label and map cursor stay hidden until discovered.
  hidden?: boolean;

  // Node is fully unrendered/unclickable/unnavigable until every listed collectible has been found.
  invisibleUntilCollectibleIdsFound?: CollectibleId[];
};

export type PostFelContentEntry = IsContentItem &
  HasPostFel &
  WorldNodeHideable;

export type WorldNodeAnimatable = {
  // Consecutive tileset tiles the world map cycles through from the placed one; omit for a static node.
  frames?: number;

  // Replaces the node's Tiled tile everywhere it shows; frames come from the atlas.
  sprite?: string;
  spritesheet?: AtlasedImage;
};

export type WorldNodeSprite = {
  sprite: string;
  spritesheet: AtlasedImage;
};

export type WorldNodeDisplayContent = HasNodeBackground & WorldNodeAnimatable;

export type WorldNodeDevelopmentLevel = {
  costs: CostItem[];

  // Ticks between paying for this level and it taking effect.
  developTime: number;
};

// Level 0 = undeveloped; reaching level N (1..levels.length) pays levels[N-1].costs.
export type WorldNodeDevelopable = {
  levels: WorldNodeDevelopmentLevel[];
};

export type WorldNodeDevelopableContent =
  GatheringContent | ShrineContent | OutpostContent;

export type WorldNodeDevelopableType = WorldNodeDevelopableContent['__type'];

// `level` is the level the node reaches once this development finishes.
export type WorldNodeDevelopmentDue = {
  nodeName: string;
  content: WorldNodeDevelopableContent;
  level: number;
};

export type WorldNodeEntry = {
  mapName: string;
  x: number;
  y: number;
  nodeName: string;
  nodeData: TiledObject;
};

export type WorldNodePositionMap = Record<
  string,
  Record<number, Record<number, WorldNodeEntry>>
>;

export type WorldNodeNameMap = Record<string, WorldNodeEntry>;

export type WorldNodeLookup = {
  byPosition: WorldNodePositionMap;
  byName: WorldNodeNameMap;
};

export type WorldNodeInteractionKind =
  | 'Gather'
  | 'Explore'
  | 'ExploreRandom'
  | 'Trade'
  | 'Travel'
  | 'Shrine'
  | 'Outpost'
  | 'Trainer'
  | 'Exchange'
  | 'Choice'
  | 'Gate';

export type WorldNodeProgressKind = Extract<
  WorldNodeInteractionKind,
  'Gather' | 'Explore'
>;

// Completion rewards obtained, or a CollectibleGate's required collectibles found.
export type WorldNodeObtainedProgress = {
  obtained: number;
  total: number;
};

// `current` is 1-based (the fight in progress); `total` is the encounter's fight count.
export type WorldNodeEncounterProgress = {
  current: number;
  total: number;
  fraction: number;
};

export type WorldNodeLabelInfo = {
  kind: WorldNodeInteractionKind;
  text: string;
  difficulty?: DifficultyTier;
};

export type PixiNodeLabelResolver = (
  object: TiledObject,
) => WorldNodeLabelInfo | undefined;

export type WorldNodeStatusBadge = 'Beaten' | 'NotBeaten' | 'Developed';

export type WorldNodeStatusInfo = {
  // Undefined when the node can badge but currently shouldn't (e.g. a developable node short of max level).
  badge?: WorldNodeStatusBadge;
};

export type PixiNodeStatusResolver = (
  object: TiledObject,
) => WorldNodeStatusInfo | undefined;

// Resolved reward display info.
export type RewardContentInfo = {
  name: string;
  sprite: string;
  spritesheet: AtlasedImage;
};

// Carries the full entry (not a precomputed sprite frame).
export type ExploreNodeFarmOption = {
  nodeName: string;
  levelLabel: string;
  difficulty?: DifficultyTier;
  entry: WorldNodeEntry;
  // ng-select greys out a disabled item.
  disabled?: boolean;
  lockedReason?: string;
};

// One option in the Farm Node clause's reward picker, scoped to a single
// node's completion rewards.
export type FarmNodeRewardOption = RewardContentInfo & {
  key: string;
  reward: RewardIdentity;
};
