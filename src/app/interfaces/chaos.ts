import type {
  CaravanTokenTrade,
  CaravanTrade,
} from '@interfaces/content-caravan-trader';
import type { CollectibleId } from '@interfaces/content-collectible';
import type { ItemId } from '@interfaces/content-item';
import type { RecipeContent } from '@interfaces/content-recipe';
import type { DroppedReward } from '@interfaces/droppable';

// A shuffled drop or trade row with the level it's obtained at.
export type ChaosLeveledRow = [
  DroppedReward | CaravanTrade | CaravanTokenTrade,
  number,
];

// The nodes that hand out a shuffled collectible, and the lowest level among them.
export type ChaosSlot = { nodeNames: string[]; level: number };

// Each world node's neighbors: nodes on the same map reachable without crossing another node, plus a teleport's arrival.
export type ChaosWorldGraph = Record<string, string[]>;

export type ChaosSlots = Partial<Record<CollectibleId, ChaosSlot>>;

// What the key solver works from: the shuffled slots, their ids in a fixed order, and every collectible left as content says.
export type ChaosKeyContext = {
  slots: ChaosSlots;
  ids: CollectibleId[];
  unshuffled: CollectibleId[];
};

// What the gather deal check needs to judge whether a cost can be paid.
export type ChaosGatherSupply = {
  gathered: Set<ItemId>;
  gatherNames: Set<string>;
  // Where this run's drop shuffle hands each item out, by the content item it replaced.
  origins: Partial<Record<ItemId, ItemId>>;
  recipes: Map<ItemId, RecipeContent[]>;
};
