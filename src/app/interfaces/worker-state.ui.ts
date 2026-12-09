import type { ItemId } from '@interfaces/content-item';
import type { RecipeId } from '@interfaces/content-recipe';
import type { DifficultyTier } from '@interfaces/difficulty-tier';
import type {
  WorkerAssignmentItemOption,
  WorkerAssignmentKind,
} from '@interfaces/worker-state';

export type WorkerAssignmentMaterialOption = WorkerAssignmentItemOption & {
  nodeNames: string[];
  disabled: boolean;
  disabledReason?: string;
};

export type WorkerRecipeOption = {
  recipeId: RecipeId;
  name: string;
  tradeskillName: string;
  sprite: string;
  staminaCost: number;
  levelRangeLabel: string;
  difficulty: DifficultyTier;
  noXp: boolean;
  owned: number;
  disabled: boolean;
  disabledReason?: string;
};

// Undefined fields were cleared by the player; the count is only set by typing.
export type WorkerOrderDraft = {
  kind: WorkerAssignmentKind;
  nodeName?: string;
  itemId?: ItemId;
  recipeId?: RecipeId;
  count?: string;
};
