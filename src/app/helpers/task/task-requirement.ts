import { ledgerHas } from '@felfhenor/core';
import { dropsForRun } from '@helpers/chaos/chaos-rows';
import { getEntry } from '@helpers/content/content';
import { tradeskillBuildingIn } from '@helpers/crafting/tradeskill';
import { isClearProofReward } from '@helpers/item/loot';
import { traderTokenId } from '@helpers/item/materials';
import {
  isTaskRequirementCounter,
  taskRequirementNodeName,
} from '@helpers/task/task';
import { taskStateRequirementSatisfied } from '@helpers/task/task-requirement-state';
import type {
  EncounterContent,
  EncounterRandomContent,
  GameState,
  RecipeContent,
  TaskRequirement,
  TaskRequirementCounter,
} from '@interfaces';

function recipeResultDiscovered(
  state: GameState,
  recipe: RecipeContent,
): boolean {
  const { result } = recipe;
  if ('itemId' in result)
    return ledgerHas(state.discoveredMaterials, result.itemId);
  if ('equipmentId' in result) {
    return ledgerHas(state.discoveredEquipment, result.equipmentId);
  }
  return !!state.collectibles[result.collectibleId];
}

function recipeLikelyCrafted(state: GameState, recipe: RecipeContent): boolean {
  return (
    recipeResultDiscovered(state, recipe) &&
    tradeskillBuildingIn(state, recipe.tradeskillId).level >
      recipe.minTradeskillLevel
  );
}

// A clear is only provable through a guaranteed completion reward; kills alone don't mean the encounter was finished.
function encounterGuaranteedRewardFound(
  state: GameState,
  nodeName: string,
): boolean {
  const encounter = getEntry<EncounterContent | EncounterRandomContent>(
    nodeName,
  );
  return dropsForRun(encounter?.completionRewards ?? []).some((reward) => {
    if (!isClearProofReward(reward)) return false;
    if ('collectibleId' in reward)
      return !!state.collectibles[reward.collectibleId];
    if ('workerId' in reward)
      return ledgerHas(state.discoveredWorkers, reward.workerId);
    return false;
  });
}

// Counter progress isn't recorded before tasks existed, so older saves are judged from discovery ledgers instead.
export function taskCounterRequirementHasEvidence(
  state: GameState,
  requirement: TaskRequirementCounter,
): boolean {
  switch (requirement.kind) {
    case 'GatherItem':
      return (
        ledgerHas(
          state.visitedWorldNodes,
          taskRequirementNodeName(requirement) ?? requirement.nodeName,
        ) && ledgerHas(state.discoveredMaterials, requirement.itemId)
      );
    case 'CraftRecipe': {
      const recipe = getEntry<RecipeContent>(requirement.recipeId);
      return !!recipe && recipeLikelyCrafted(state, recipe);
    }
    case 'ClearEncounter':
      return encounterGuaranteedRewardFound(state, requirement.nodeName);
    case 'FulfillCommission':
      return ledgerHas(state.discoveredMaterials, traderTokenId());
    case 'CastAstralSpell':
      return state.activeAstralProjectorSpells.some(
        (spell) => spell.astralProjectorId === requirement.astralProjectorId,
      );
    case 'ColosseumTurnBasedFight':
      return false;
  }
}

export function taskRequirementSatisfiedOnLoad(
  state: GameState,
  requirement: TaskRequirement,
): boolean {
  return isTaskRequirementCounter(requirement)
    ? taskCounterRequirementHasEvidence(state, requirement)
    : taskStateRequirementSatisfied(state, requirement);
}
