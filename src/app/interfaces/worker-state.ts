import type { Ledger } from '@felfhenor/core';
import type { ItemId } from '@interfaces/content-item';
import type { RecipeId } from '@interfaces/content-recipe';
import type { WorkerId } from '@interfaces/content-worker';
import type { CostItem } from '@interfaces/cost';
import type { DifficultyTier } from '@interfaces/difficulty-tier';
import type { CurrentLocation } from '@interfaces/state-game';
import type { TravelStep } from '@interfaces/travel';
import type {
  RewardContentInfo,
  WorldNodeEntry,
} from '@interfaces/world-nodes';

// Units left on a counted order; absent = repeat forever.
type WorkerOrderCount = { remaining?: number };

export type WorkerGatherAssignment = WorkerOrderCount & {
  nodeName: string;
  itemId: ItemId;
};

export type WorkerCraftAssignment = WorkerOrderCount & {
  recipeId: RecipeId;
};

export type WorkerAssignmentKind = 'Gather' | 'Combat' | 'Craft';

// Told apart structurally ('recipeId' in a) so pre-crafting saves load unchanged.
export type WorkerAssignment = WorkerGatherAssignment | WorkerCraftAssignment;

export type WorkerStatusAtDuchy = {
  kind: 'AtDuchy';
};

// A snapshot taken at trip-start, distinct from the live `WorkerState.assignment` -
// a worker reassigned mid-trip turns back and starts the new job once home.
export type WorkerStatusTravelingTo = {
  kind: 'TravelingTo';
  nodeName: string;
  itemId: ItemId;
  path: TravelStep[];
  ticksIntoStep: number;
};

export type WorkerStatusGathering = {
  kind: 'Gathering';
  nodeName: string;
  itemId: ItemId;
  itemsGathered: number;
  ticksIntoGather: number;
};

// XP is granted per unit as it's gathered, not held here - only the physical
// material is carried until delivery on arrival.
export type WorkerStatusTravelingBack = {
  kind: 'TravelingBack';
  path: TravelStep[];
  ticksIntoStep: number;
  carriedItemId?: ItemId;
  carriedQuantity: number;
};

// `materialsHeld` = one unit's inputs already taken from storage, refunded if the craft is abandoned.
export type WorkerStatusCrafting = {
  kind: 'Crafting';
  recipeId: RecipeId;
  ticksIntoCraft: number;
  materialsHeld: boolean;
};

export type WorkerStatus =
  | WorkerStatusAtDuchy
  | WorkerStatusCrafting
  | WorkerStatusTravelingTo
  | WorkerStatusGathering
  | WorkerStatusTravelingBack;

// The out-gather-home statuses both kingdom and town workers share.
export type WorkerTripStatus =
  WorkerStatusTravelingTo | WorkerStatusGathering | WorkerStatusTravelingBack;

export type WorkerGatherTickOutcome =
  | { kind: 'Progress'; ticksIntoGather: number }
  | { kind: 'UnitGathered'; itemsGathered: number };

export type WorkerState = {
  level: number;
  xp: { current: number; maximum: number };

  // The worker's own tracked tile, independent of the hero party's location.
  location: CurrentLocation;

  status: WorkerStatus;
  assignment: WorkerAssignment | null;
};

export type GameStateWorkers = {
  [key: WorkerId]: WorkerState;
};

// Permanent "ever rescued" ledger, distinct from `GameStateWorkers` (live progress) -
// same discovery-ledger split as every other collectible-like system.
export type GameStateDiscoveredWorkers = Ledger<WorkerId>;

// Display-only shape for one ready-to-level-up corner card.
export type WorkerLevelUpStatusEntry = {
  workerId: WorkerId;
  name: string;
  sprite: string;
  frames: number;
  level: number;
  cost: number;
  affordable: boolean;
};

export type WorkerIdleReason = 'AtDuchy' | 'WaitingForMaterials';

// Display-only shape for one idle-worker corner card.
export type WorkerIdleStatusEntry = {
  workerId: WorkerId;
  name: string;
  sprite: string;
  frames: number;
  reason: WorkerIdleReason;
};

// Display-only shape for one half-size worker craft square beside a tradeskill queue.
export type WorkerCraftSlot = {
  workerId: WorkerId;
  sprite: string;
  waiting: boolean;
  tooltip: string;
  missing: CostItem[];
};

export type WorkerAssignmentMode = Exclude<WorkerAssignmentKind, 'Craft'>;

export type WorkerAssignmentNodeOption = {
  nodeName: string;
  entry: WorldNodeEntry;
  staminaCost?: number;
  levelRangeLabel?: string;
  requiredPower?: number;
  difficulty?: DifficultyTier;
  noXp: boolean;
  disabled: boolean;
  blockReason?: WorkerNodeBlockReason;
  disabledReason?: string;
};

export type WorkerAssignmentItemOption = RewardContentInfo & {
  id: ItemId;
  owned: number;
};

export type WorkerNodeBlockReason =
  | { kind: 'CannotFight' }
  | { kind: 'Power'; need: number; have: number }
  | { kind: 'Level'; need: number }
  | { kind: 'NoRoute' }
  | { kind: 'Stamina'; need: number; have: number };

// An undefined route cost means the worker has no route at all.
export type WorkerNodeBlockInput = {
  mode: WorkerAssignmentMode;
  routeCost?: number;
  stamina: number;
  level: number;
  minLevel?: number;
  requiredPower?: number;
  power?: number;
  combatSpeed?: number;
};

export type WorkerMaterialSourceNode = Pick<
  WorkerAssignmentNodeOption,
  'nodeName' | 'staminaCost' | 'disabled' | 'blockReason'
>;

export type WorkerMaterialSource = {
  itemId: ItemId;
  nodeNames: string[];
  disabled: boolean;
  blockReason?: WorkerNodeBlockReason;
};
