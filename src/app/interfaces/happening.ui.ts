import type { CostItem } from '@interfaces/cost';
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
};
