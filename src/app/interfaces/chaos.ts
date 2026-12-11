import type {
  CaravanTokenTrade,
  CaravanTrade,
} from '@interfaces/content-caravan-trader';
import type { DroppedReward } from '@interfaces/droppable';

// A shuffled drop or trade row with the level it's obtained at.
export type ChaosLeveledRow = [
  DroppedReward | CaravanTrade | CaravanTokenTrade,
  number,
];
