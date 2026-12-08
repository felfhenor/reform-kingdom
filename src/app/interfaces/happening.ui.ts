import type { CostItem } from '@interfaces/cost';
import type { DropRarity } from '@interfaces/droppable';
import type { RewardContentInfo } from '@interfaces/world-nodes';

export type HappeningChoiceRow = {
  optionIndex: number;
  name: string;
  costs: CostItem[];
  canAfford: boolean;
  hasRoom: boolean;
};

export type HappeningChoiceDropRow = {
  reward: RewardContentInfo;
  quantity: number;
  // Set for equipment only, which gets the reward sparkle.
  rarity?: DropRarity;
};
