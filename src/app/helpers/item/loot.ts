import { ledgerHas, ledgerMark } from '@felfhenor/core';
import { CHARACTER_MAX_LEVEL } from '@helpers/config';
import { isRecipeTownUnique } from '@helpers/crafting/recipe-town-unique';
import { rangeAtLevel } from '@helpers/engine/leveled-range';
import { jobAbilityValue } from '@helpers/hero/job-ability';
import { applyCollectibleGrant } from '@helpers/item/collectibles';
import { newEquipmentItem } from '@helpers/item/equipment';
import { applyMaterialIncome } from '@helpers/item/materials';
import { addArmoryItems } from '@helpers/kingdom/armory';
import { rngNumberRange } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import { globalEffectSumsState } from '@helpers/state-game';
import { defaultWorkerState } from '@helpers/worker/worker-progression';
import type {
  DropChanceBonus,
  DroppedReward,
  GameState,
  ResolvedCollectibleDrop,
  ResolvedDrop,
  ResolvedEquipmentDrop,
  ResolvedRecipeDrop,
  ResolvedWorkerDrop,
} from '@interfaces';
import { clamp } from 'es-toolkit/compat';

// The global boost lifts every combat drop; Loot Goblin only equipment, Scavenger only items.
export function combatDropChanceBonus(): DropChanceBonus {
  const global = globalEffectSumsState().combatItemDropRateBoost;
  return {
    Item: global + jobAbilityValue('ItemDropRateBoost'),
    Equipment: global + jobAbilityValue('EquipmentDropRateBoost'),
    Collectible: global,
    Recipe: global,
    Worker: global,
  };
}

// Shared exhaustiveness helper for `switch (x.kind)` blocks over
// DroppedReward/ResolvedDrop - a missing case fails to compile here (via the
// `never` parameter type) rather than silently falling through at runtime.
export function assertNeverReward(value: never): never {
  throw new Error(`Unhandled reward kind: ${JSON.stringify(value)}`);
}

// Display order for a dropped reward icon: workers first (rarest/most
// novel), then collectibles, equipment, recipes, then stackable items.
// Shared by the node completion reward panel and the bestiary monster drop list.
export function rewardDisplayOrder(reward: DroppedReward): number {
  switch (reward.kind) {
    case 'Worker':
      return 0;
    case 'Collectible':
      return 1;
    case 'Equipment':
      return 2;
    case 'Recipe':
      return 3;
    case 'Item':
      return 4;
    default:
      return assertNeverReward(reward);
  }
}

function resolveDrop(
  drop: DroppedReward,
  level: number,
  bonus: DropChanceBonus,
): ResolvedDrop | undefined {
  const chance = clamp(drop.chance + (bonus[drop.kind] ?? 0), 0, 100);
  const shouldDrop = rngNumberRange(0, 99, rngRun('loot')) < chance;
  if (!shouldDrop) return undefined;

  switch (drop.kind) {
    case 'Equipment':
      return { equipmentId: drop.equipmentId, kind: 'Equipment' };
    case 'Collectible':
      return { collectibleId: drop.collectibleId, kind: 'Collectible' };
    case 'Recipe':
      return { recipeId: drop.recipeId, kind: 'Recipe' };
    case 'Worker':
      return { workerId: drop.workerId, kind: 'Worker' };
    case 'Item': {
      const range = rangeAtLevel(drop, level);
      const quantity = rngNumberRange(range.min, range.max, rngRun('loot'));
      if (quantity <= 0) return undefined;
      return { itemId: drop.itemId, quantity, kind: 'Item' };
    }
    default:
      return assertNeverReward(drop);
  }
}

// Only a guaranteed collectible/worker proves an encounter was cleared; materials can come from elsewhere.
export function isClearProofReward(drop: DroppedReward): boolean {
  return (
    drop.chance >= 100 &&
    (drop.kind === 'Collectible' || drop.kind === 'Worker')
  );
}

// Town-exclusive recipes, and recipes or workers this run's edicts disabled, never roll; a recipe above the tradeskill level still does.
export function isDropUsable(drop: DroppedReward): boolean {
  const sums = globalEffectSumsState();
  if (drop.kind === 'Worker') return !sums.workersDisabled;
  if (drop.kind !== 'Recipe') return true;
  return !sums.tradeskillsDisabled && !isRecipeTownUnique(drop.recipeId);
}

export function isDropRollable(drop: DroppedReward, level: number): boolean {
  return (
    (drop.minLevel ?? 0) <= level &&
    (drop.maxLevel ?? CHARACTER_MAX_LEVEL) >= level &&
    isDropUsable(drop)
  );
}

export function rollDroppedRewards(
  rewards: DroppedReward[],
  level: number,
  bonus: DropChanceBonus = {},
): ResolvedDrop[] {
  return rewards
    .filter((drop) => isDropRollable(drop, level))
    .map((drop) => resolveDrop(drop, level, bonus))
    .filter((drop): drop is ResolvedDrop => !!drop);
}

function applyEquipmentDrop(
  state: GameState,
  drop: ResolvedEquipmentDrop,
): boolean {
  return (
    addArmoryItems(
      state,
      drop.equipmentId,
      [newEquipmentItem(drop.equipmentId)],
      true,
    ).length > 0
  );
}

function applyCollectibleDrop(
  state: GameState,
  drop: ResolvedCollectibleDrop,
): void {
  applyCollectibleGrant(state, drop.collectibleId, 1);
}

function applyWorkerDrop(state: GameState, drop: ResolvedWorkerDrop): boolean {
  if (ledgerHas(state.discoveredWorkers, drop.workerId)) return false;

  ledgerMark(state.discoveredWorkers, drop.workerId);
  state.workers[drop.workerId] = defaultWorkerState();
  return true;
}

function applyRecipeDrop(state: GameState, drop: ResolvedRecipeDrop): boolean {
  if (ledgerHas(state.discoveredRecipes, drop.recipeId)) return false;

  ledgerMark(state.discoveredRecipes, drop.recipeId);
  return true;
}

// Mutates `state` directly with no side effects, for callers already inside their own `updateGamestate`.
// False when the drop changed nothing: a repeat recipe/worker, or equipment past the armory's overflow cap.
export function applyResolvedDropToState(
  state: GameState,
  drop: ResolvedDrop,
): boolean {
  switch (drop.kind) {
    case 'Item':
      applyMaterialIncome(state, drop.itemId, drop.quantity);
      return true;
    case 'Equipment':
      return applyEquipmentDrop(state, drop);
    case 'Collectible':
      applyCollectibleDrop(state, drop);
      return true;
    case 'Recipe':
      return applyRecipeDrop(state, drop);
    case 'Worker':
      return applyWorkerDrop(state, drop);
    default:
      return assertNeverReward(drop);
  }
}
