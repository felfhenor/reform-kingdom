import type { ItemContent } from '@interfaces/content-item';
import type { RewardContentInfo } from '@interfaces/world-nodes';

export type HappeningChoiceCost = {
  content?: ItemContent;
  required: number;
  owned: number;
};

export type HappeningChoiceRow = {
  optionIndex: number;
  name: string;
  costs: HappeningChoiceCost[];
  canAfford: boolean;
  hasRoom: boolean;
};

export type HappeningChoiceDropRow = {
  reward: RewardContentInfo;
  quantity: number;
};
