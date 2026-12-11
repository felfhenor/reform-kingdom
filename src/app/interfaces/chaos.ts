import type {
  CaravanTokenTrade,
  CaravanTrade,
} from '@interfaces/content-caravan-trader';
import type { CollectibleId } from '@interfaces/content-collectible';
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
