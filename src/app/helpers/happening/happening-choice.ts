import { ledgerMark } from '@felfhenor/core';
import { getEntry } from '@helpers/content/content';
import { timerTicksElapsed } from '@helpers/engine/timer';
import { happeningConditionsMet } from '@helpers/happening/happening-condition';
import { happeningsAll } from '@helpers/happening/happening-content';
import {
  happeningTriggeredSlotPick,
  isHappeningAvailable,
} from '@helpers/happening/happening-pick';
import {
  happeningClearFlagsInState,
  happeningMarkResolvedInState,
  happeningResolveInState,
} from '@helpers/happening/happening-slot';
import {
  applyGlobalEffectAdd,
  applyGlobalEffectRemove,
} from '@helpers/hero/global-effect-state';
import {
  applyResolvedDropToState,
  rollDroppedRewards,
} from '@helpers/item/loot';
import { armoryOverflowCapForState } from '@helpers/kingdom/armory-global-effects';
import { rngChoiceWeighted } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import { isPartyAtNode } from '@helpers/world';
import {
  stateCanAffordCost,
  worldNodeSpendCost,
} from '@helpers/world-node/world-node-cost';
import type {
  GameState,
  HappeningChoiceApplied,
  HappeningChoiceOption,
  HappeningChoiceOutcome,
  HappeningChoiceResult,
  HappeningContent,
  HappeningId,
  HappeningRemovedSlot,
} from '@interfaces';
import { max } from 'es-toolkit/compat';

// Choice rewards don't scale, so they always roll as if at level 1.
const CHOICE_REWARD_LEVEL = 1;

export function happeningChoiceAt(
  state: GameState,
  slotName: string,
): HappeningContent | undefined {
  const active = state.happenings.active[slotName];
  const happening = active
    ? getEntry<HappeningContent>(active.happeningId)
    : undefined;
  return happening?.kind === 'Choice' ? happening : undefined;
}

function equipmentRewardCount(result: HappeningChoiceResult): number {
  return result.rewards.filter((reward) => reward.kind === 'Equipment').length;
}

// Checked before rolling, so a full armory can't be used to reroll.
export function happeningChoiceHasArmoryRoom(
  state: GameState,
  option: HappeningChoiceOption,
): boolean {
  const needed = max(option.results.map(equipmentRewardCount)) ?? 0;
  const room = armoryOverflowCapForState(state) - state.armory.length;
  return needed === 0 || room >= needed;
}

function choiceRefusal(
  state: GameState,
  slotName: string,
  option?: HappeningChoiceOption,
): HappeningChoiceOutcome | undefined {
  if (!option || state.world.combat || !isPartyAtNode(slotName)) {
    return 'invalid';
  }
  if (!stateCanAffordCost(state, option.costs)) return 'unaffordable';
  if (!happeningChoiceHasArmoryRoom(state, option)) return 'full';
  return undefined;
}

function removeHappeningsInState(
  state: GameState,
  happeningIds: HappeningId[],
): HappeningRemovedSlot[] {
  happeningIds.forEach((id) => ledgerMark(state.happenings.removed, id));
  const slots = Object.entries(state.happenings.active)
    .filter(([, active]) => happeningIds.includes(active.happeningId))
    .map(([slotName, active]) => ({
      slotName,
      happeningId: active.happeningId,
    }));
  slots.forEach(({ slotName, happeningId }) => {
    happeningClearFlagsInState(state, happeningId);
    delete state.happenings.active[slotName];
  });
  return slots;
}

function applyChoiceGlobalEffects(
  state: GameState,
  result: HappeningChoiceResult,
): void {
  const now = timerTicksElapsed();
  result.globalEffects.forEach(({ globalEffectId, duration }) => {
    applyGlobalEffectRemove(state, globalEffectId);
    applyGlobalEffectAdd(state, globalEffectId, duration, now);
  });
}

function applyChoiceResult(
  state: GameState,
  slotName: string,
  result: HappeningChoiceResult,
): HappeningChoiceApplied {
  const drops = rollDroppedRewards(result.rewards, CHOICE_REWARD_LEVEL).filter(
    (drop) => applyResolvedDropToState(state, drop),
  );
  applyChoiceGlobalEffects(state, result);
  result.setFlags.forEach((flag) => {
    ledgerMark(state.happenings.flags, flag);
    state.happenings.flagSlots[flag] = slotName;
  });
  const removedSlots = removeHappeningsInState(
    state,
    result.removeHappeningIds,
  );
  happeningResolveInState(state, slotName);
  const spawnedId = spawnInPlaceInState(state, slotName);

  return { outcome: 'ok', result, drops, removedSlots, spawnedId };
}

// In the same write as its flag, so the party can't leave before it appears.
function spawnInPlaceInState(
  state: GameState,
  slotName: string,
): HappeningId | undefined {
  const happening = happeningsAll().find(
    (candidate) =>
      candidate.spawnInPlace &&
      isHappeningAvailable(state, candidate) &&
      happeningConditionsMet(state, candidate.spawnConditions) &&
      happeningTriggeredSlotPick(state, candidate, new Set())?.nodeName ===
        slotName,
  );
  if (!happening) return undefined;

  state.happenings.active[slotName] = {
    happeningId: happening.id,
    spawnedAtTick: timerTicksElapsed(),
  };
  return happening.id;
}

// The fight happening takes over the slot, so losing or fleeing can't reroll the choice.
function applyChoiceFight(
  state: GameState,
  slotName: string,
  choice: HappeningContent,
  result: HappeningChoiceResult,
): HappeningChoiceApplied {
  happeningMarkResolvedInState(state, choice.id);
  state.happenings.active[slotName] = {
    happeningId: result.happeningId as HappeningId,
    spawnedAtTick: timerTicksElapsed(),
  };
  return {
    outcome: 'ok',
    result,
    drops: [],
    removedSlots: [],
    spawnedId: result.happeningId as HappeningId,
  };
}

export function applyHappeningChoice(
  state: GameState,
  slotName: string,
  optionIndex: number,
  forcedResultIndex?: number,
): HappeningChoiceApplied {
  const choice = happeningChoiceAt(state, slotName);
  const option = choice?.options[optionIndex];
  const refusal = choice ? choiceRefusal(state, slotName, option) : 'invalid';
  if (refusal || !choice || !option) {
    return { outcome: refusal ?? 'invalid', drops: [], removedSlots: [] };
  }

  const result =
    forcedResultIndex === undefined
      ? rngChoiceWeighted(
          option.results,
          (r) => r.weight,
          rngRun('happeningChoice'),
        )
      : option.results[forcedResultIndex];
  if (!result) return { outcome: 'invalid', drops: [], removedSlots: [] };

  worldNodeSpendCost(state, option.costs);
  return result.happeningId
    ? applyChoiceFight(state, slotName, choice, result)
    : applyChoiceResult(state, slotName, result);
}
