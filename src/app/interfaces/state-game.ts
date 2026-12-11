import type { Ledger } from '@felfhenor/core';
import type { GameStateCaravans } from '@interfaces/caravan-state';
import type { Character } from '@interfaces/character';
import type { Combat } from '@interfaces/combat';
import type { GameStateCommissions } from '@interfaces/commission-state';
import type { AstralProjectorId } from '@interfaces/content-astralprojector';
import type { CaravanId } from '@interfaces/content-caravan';
import type { CaravanTraderId } from '@interfaces/content-caravan-trader';
import type { CollectibleId } from '@interfaces/content-collectible';
import type { EdictId } from '@interfaces/content-edict';
import type { EquipmentId } from '@interfaces/content-equipment';
import type { GatheringId } from '@interfaces/content-gathering';
import type { GlobalEffect } from '@interfaces/content-globaleffect';
import type { ItemId } from '@interfaces/content-item';
import type { MonsterId } from '@interfaces/content-monster';
import type { RecipeId } from '@interfaces/content-recipe';
import type { TaskId } from '@interfaces/content-task';
import type { TrainerId } from '@interfaces/content-trainer';
import type { GameStateTradeskills } from '@interfaces/crafting';
import type { AutoModeState } from '@interfaces/decree';
import type { EquipmentItem } from '@interfaces/equipment';
import type { GameStateExploreRandom } from '@interfaces/explore-random';
import type { GatheringState } from '@interfaces/gathering';
import type { GlobalEffectSums } from '@interfaces/global-effect-sums';
import type { GameStateHappenings } from '@interfaces/happening';
import type { Branded } from '@interfaces/identifiable';
import type { LootFilterSettings } from '@interfaces/loot-filter';
import type { ModRef } from '@interfaces/mod';
import type { GameStateRegalias } from '@interfaces/regalia';
import type { GameStateRunStats } from '@interfaces/run-stats';
import type { GameStateTowns } from '@interfaces/town-state';
import type { TravelState } from '@interfaces/travel';
import type {
  GameStateDiscoveredWorkers,
  GameStateWorkers,
} from '@interfaces/worker-state';

export type GameId = Branded<string, 'GameId'>;

export type CurrentLocation = {
  mapName: string;
  x: number;
  y: number;
};

export type GameStateWorld = {
  party: Character[];
  combat?: Combat;
  currentLocation: CurrentLocation;
  travel: TravelState;
  gathering: GatheringState;
  autoMode: AutoModeState;
  exploreRandom: GameStateExploreRandom;
  caravans: GameStateCaravans;
  commissions: GameStateCommissions;
  towns: GameStateTowns;
  // The node name recalled to on Deaths Door - undefined means the Duchy.
  homeNodeName?: string;
  // Tick of the last Intimidation auto-win - undefined until the first one.
  intimidationLastTick?: number;
  // Tick of the last shrine prayer - undefined until the first one.
  prayerLastTick?: number;
};

export type MaterialId = ItemId;

export type GameStateMaterials = {
  [key: MaterialId]: { quantity: number; foundAt: number };
};

// Unlike `materials` (deletes the entry once stock hits 0), this is never pruned on spend - a standing "has this ever been found" flag.
export type GameStateDiscoveredMaterials = Ledger<MaterialId>;

// Where a collectible was found is derived fresh from content each render, so this only tracks ownership.
export type GameStateCollectibles = {
  [key: CollectibleId]: {
    quantity: number;
    foundAt: number;
  };
};

// Unlike `armory`, this is never pruned on equip/sell/breakdown - it's a standing "has this ever been found" flag.
export type GameStateDiscoveredEquipment = Ledger<EquipmentId>;

// Marked when the player opens a caravan's trade UI - gates which caravans
// show in the Commissions panel. Keyed by caravan (not trader), since
// traders don't map 1:1 to a caravan brand.
export type GameStateDiscoveredCaravans = Ledger<CaravanId>;

// Marked when the player visits a caravan staffed by this trader.
export type GameStateDiscoveredTraders = Ledger<CaravanTraderId>;

// Marked when the player opens a trainer's Visit modal - unlocks the heroes' Teachings list.
export type GameStateDiscoveredTrainers = Ledger<TrainerId>;

// Level-learned recipes never appear here. No stored location.
export type GameStateDiscoveredRecipes = Ledger<RecipeId>;

// One-time ledger of already-announced unlocks.
export type GameStateDiscoveredAstralProjectorSpells =
  Ledger<AstralProjectorId>;

export type GameStateActiveAstralProjectorSpell = {
  astralProjectorId: AstralProjectorId;
  startedAtTick: number;
  expiresAtTick: number;
};

// Keyed by Tiled node name (no branded id for world nodes), recorded on arrival at any node type.
export type GameStateVisitedWorldNodes = Ledger;

// Set while the next level is being developed; the level only increments once this tick is reached.
export type GameStateWorldNodeLevel = {
  level: number;
  developCompletesAtTick?: number;
};

// Keyed by Tiled node name; shared by every developable node type.
export type GameStateWorldNodeLevels = {
  [key: string]: GameStateWorldNodeLevel;
};

export type GameStateWorldNodeDevelopmentSlice =
  'gatherNodeLevels' | 'shrines' | 'outposts';

export type GameStateGatherNodeLevels = GameStateWorldNodeLevels;

export type GameStateShrineLevels = GameStateWorldNodeLevels;

export type GameStateOutpostLevels = GameStateWorldNodeLevels;

// Unlike `visitedWorldNodes` (recorded on arrival), this tracks hidden nodes revealed on click.
export type GameStateWorldDiscoveries = Ledger;

// Keyed by Tiled map name, recorded on arrival.
export type GameStateDiscoveredMaps = Ledger;

// ExploreNode names, recorded on each encounter clear.
export type GameStateClearedWorldNodes = Ledger;

// Created per task on load; `completedAt` latches so spending the gathered items can't undo a task.
export type GameStateTasks = {
  [key: TaskId]: { progress: number; completedAt?: number; claimedAt?: number };
};

// One-time ledger of tutorials already shown to the player.
export type GameStateTutorials = Ledger;

// Keyed by Tiled map name; one-time ledger of region intros already shown.
export type GameStateRegionIntros = Ledger;

// `kills` keeps counting past the first kill (unlike other discovery slices) for the bestiary's running count; an entry made by Analyze can have 0. `minLevelFound`/`maxLevelFound` are actual fought (killed or analyzed) levels, not encounter data's theoretical range.
export type GameStateBestiary = {
  [key: MonsterId]: {
    foundAt: number;
    kills: number;
    minLevelFound: number;
    maxLevelFound: number;
    foundAtNodes: string[];
    analyzed: boolean;
  };
};

// Keyed by node name + reward key; clears since that completion reward last dropped there.
export type GameStateDropPity = Record<string, number>;

// Each table maps a content id to the id the run gives in its place; ids it omits map to themselves.
export type ChaosTable<T extends string> = Partial<Record<T, T>>;

// A gather result by where content puts it.
export type ChaosGatherRow = { gatheringId: GatheringId; index: number };

// One node's rows that share a material, dealt together so the material keeps every level it had.
export type ChaosGatherUnit = {
  rows: ChaosGatherRow[];
  items: ItemId[];
  tiers: number[];
  // Yields at every level from its first through its home node's top, so it never runs out there.
  permanent: boolean;
};

// Each listed gather node yields exactly these rows; unlisted nodes yield their own.
export type ChaosGatherTable = Partial<Record<GatheringId, ChaosGatherRow[]>>;

export type GameStateChaos = {
  collectibles: ChaosTable<CollectibleId>;
  monsters: ChaosTable<MonsterId>;
  items: ChaosTable<ItemId>;
  equipment: ChaosTable<EquipmentId>;
  gathering: ChaosGatherTable;
};

export type GameStateClock = {
  numTicks: number;
  lastSaveTick: number;
};

export type GameStateMeta = {
  version: number;
  isSetup: boolean;
  isPaused: boolean;
  createdAt: number;
  // Set at setup only, so runs from before seeds show none; for now only the chaos edict reads it.
  seed: string;
  // Set only by the new-game screen, so saves from before the crawl existed never play it.
  titleCrawlPending: boolean;
  outroCrawlSeen: boolean;
  victoryPopupSeen: boolean;
  // Set when a wipe ends the run; the game stays held until the run is ended.
  runLost?: boolean;
  // Stamped at setup by the demo build, which only accepts its own saves.
  isDemo?: boolean;
  demoEndSeen?: boolean;
  // Wall-clock stamp of the last save; missing on saves from before it existed.
  savedAt?: number;
  mods: ModRef[];
};

export type GameState = {
  meta: GameStateMeta;
  gameId: GameId;
  clock: GameStateClock;
  world: GameStateWorld;
  // Picked at world setup and fixed for the run.
  edicts: EdictId[];
  // The Legacy's cleared edicts as of world setup; they stock the edict reward exchange.
  legacyClearedEdicts: EdictId[];
  // Generated from the run seed at world setup when a chaos edict is picked, and fixed for the run.
  chaos: GameStateChaos;
  runStats: GameStateRunStats;
  materials: GameStateMaterials;
  discoveredMaterials: GameStateDiscoveredMaterials;
  collectibles: GameStateCollectibles;
  armory: EquipmentItem[];
  regalias: GameStateRegalias;
  lootFilters: LootFilterSettings;
  discoveredEquipment: GameStateDiscoveredEquipment;
  discoveredCaravans: GameStateDiscoveredCaravans;
  discoveredTraders: GameStateDiscoveredTraders;
  discoveredTrainers: GameStateDiscoveredTrainers;
  discoveredRecipes: GameStateDiscoveredRecipes;
  visitedWorldNodes: GameStateVisitedWorldNodes;
  gatherNodeLevels: GameStateGatherNodeLevels;
  shrines: GameStateShrineLevels;
  outposts: GameStateOutpostLevels;
  worldDiscoveries: GameStateWorldDiscoveries;
  discoveredMaps: GameStateDiscoveredMaps;
  clearedWorldNodes: GameStateClearedWorldNodes;
  happenings: GameStateHappenings;
  bestiary: GameStateBestiary;
  dropPity: GameStateDropPity;
  workers: GameStateWorkers;
  discoveredWorkers: GameStateDiscoveredWorkers;
  globalEffects: GlobalEffect[];
  globalEffectSums: GlobalEffectSums;
  tradeskills: GameStateTradeskills;
  discoveredAstralProjectorSpells: GameStateDiscoveredAstralProjectorSpells;
  activeAstralProjectorSpells: GameStateActiveAstralProjectorSpell[];
  tutorials: GameStateTutorials;
  regionIntros: GameStateRegionIntros;
  tasks: GameStateTasks;
};
