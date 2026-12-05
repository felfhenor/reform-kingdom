import { ledgerHas } from '@felfhenor/core';
import { taskStateRequirementSatisfied } from '@helpers/task/task-requirement-state';
import type { GameState, HappeningCondition } from '@interfaces';

export function happeningConditionMet(
  state: GameState,
  condition: HappeningCondition,
): boolean {
  switch (condition.kind) {
    case 'ClearNode':
      return ledgerHas(state.clearedWorldNodes, condition.nodeName);
    case 'SealRegion':
      return state.runStats.seals[condition.regionId] !== undefined;
    case 'VisitMap':
      return ledgerHas(state.discoveredMaps, condition.mapName);
    case 'HappeningFlag':
      return ledgerHas(state.happenings.flags, condition.flag);
    case 'ResolveHappening':
      return ledgerHas(state.happenings.resolved, condition.happeningId);
    case 'OwnItem':
      return (
        (state.materials[condition.itemId]?.quantity ?? 0) >= condition.quantity
      );
    default:
      return taskStateRequirementSatisfied(state, condition);
  }
}

export function happeningConditionsMet(
  state: GameState,
  conditions: HappeningCondition[],
): boolean {
  return conditions.every((condition) =>
    happeningConditionMet(state, condition),
  );
}
