import { categoryMessageLog } from '@helpers/combat/combat-log';
import { resolvedDropLogPart } from '@helpers/combat/combat-rewards';
import { getEntry } from '@helpers/content/content';
import {
  autoModeIsEnabled,
  autoModeToggle,
} from '@helpers/decree/auto-mode-state';
import { encounterStartFight } from '@helpers/encounter/encounter';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { notifyError } from '@helpers/engine/notify';
import { happeningChoiceOpen } from '@helpers/engine/ui';
import {
  applyHappeningChoice,
  happeningChoiceHasArmoryRoom,
} from '@helpers/happening/happening-choice';
import {
  happeningAtSlot,
  happeningForcedAtSlot,
} from '@helpers/happening/happening-slot';
import {
  happeningLogLeave,
  happeningLogSpawn,
} from '@helpers/happening/happening-spawn';
import { i18nLabels, t } from '@helpers/i18n/i18n';
import { contentText } from '@helpers/i18n/i18n-content';
import { randomEventSlotMapName } from '@helpers/maps';
import { gamestate, updateGamestate } from '@helpers/state-game';
import {
  taskEventCollectibleGained,
  taskEventWorkerRescued,
} from '@helpers/task/task-events';
import { isPartyAtNode } from '@helpers/world';
import { stateCanAffordCost } from '@helpers/world-node/world-node-cost';
import { rewardContentInfo } from '@helpers/world-node/world-node-rewards';
import { worldNodeByName } from '@helpers/world-node/world-nodes';
import type {
  HappeningChoiceApplied,
  ItemContent,
  HappeningChoiceDropRow,
  HappeningChoiceOutcome,
  HappeningChoiceRow,
  HappeningContent,
  ResolvedDrop,
  WorldNodeEntry,
} from '@interfaces';
import { compact } from 'es-toolkit/compat';

const CHOICE_ERRORS: Record<
  Exclude<HappeningChoiceOutcome, 'ok'>,
  string
> = i18nLabels('happening.choiceError', ['invalid', 'unaffordable', 'full']);

function happeningChoiceLog(
  happening: HappeningContent,
  slotName: string,
  optionIndex: number,
  applied: HappeningChoiceApplied,
): void {
  const mapName = randomEventSlotMapName(slotName) ?? slotName;
  const description = happeningChoiceResultText(
    happening,
    optionIndex,
    applied,
  );
  if (description) categoryMessageLog('Travel', mapName, description);

  const rewards = compact(applied.drops.map(resolvedDropLogPart));
  if (rewards.length === 0) return;
  categoryMessageLog(
    'Travel',
    mapName,
    t('happening.choiceReceived', {
      html: rewards.map((reward) => reward.html).join(', '),
    }),
    compact(rewards.map((reward) => reward.icon)),
  );
}

function happeningChoiceRecordDrops(drops: ResolvedDrop[]): void {
  drops.forEach((drop) => {
    if (drop.kind === 'Collectible') {
      void taskEventCollectibleGained(drop.collectibleId);
    }
    if (drop.kind === 'Worker') void taskEventWorkerRescued(drop.workerId);
  });
}

function happeningChoiceStartFight(
  applied: HappeningChoiceApplied,
  slotName: string,
): void {
  const fight = applied.result?.happeningId
    ? getEntry<HappeningContent>(applied.result.happeningId)
    : undefined;
  if (fight) encounterStartFight(fight.encounterId, 0, slotName);
}

function happeningChoiceLogSpawn(
  applied: HappeningChoiceApplied,
  slotName: string,
): void {
  const spawned = applied.spawnedId
    ? getEntry<HappeningContent>(applied.spawnedId)
    : undefined;
  const slot = worldNodeByName(slotName);
  if (spawned && slot) happeningLogSpawn(spawned, slot);
}

export async function happeningChoose(
  slotName: string,
  optionIndex: number,
  forcedResultIndex?: number,
): Promise<HappeningChoiceApplied | undefined> {
  const happening = happeningAtSlot(slotName);
  if (happening?.kind !== 'Choice') return undefined;

  let applied: HappeningChoiceApplied | undefined;
  await updateGamestate((state) => {
    applied = applyHappeningChoice(
      state,
      slotName,
      optionIndex,
      forcedResultIndex,
    );
    return state;
  });
  if (!applied) return undefined;

  if (applied.outcome !== 'ok') {
    notifyError(CHOICE_ERRORS[applied.outcome]);
    return applied;
  }

  // Like a travel click, so Auto Mode can't walk away from a forced follow-up.
  if (autoModeIsEnabled()) autoModeToggle(false);

  happeningChoiceLog(happening, slotName, optionIndex, applied);
  happeningChoiceRecordDrops(applied.drops);
  applied.removedSlots.forEach(({ slotName: removedSlot, happeningId }) => {
    const removed = getEntry<HappeningContent>(happeningId);
    if (removed) happeningLogLeave(removed, removedSlot);
  });
  analyticsSendDesignEvent(
    `World:Happening:Choice:${analyticsSafeSegment(happening.name)}:${optionIndex}`,
  );
  happeningChoiceStartFight(applied, slotName);
  happeningChoiceLogSpawn(applied, slotName);
  return applied;
}

// Closing a result faces the follow-up choice it left under the party.
export function happeningEngageForced(entry: WorldNodeEntry): void {
  const happening = happeningForcedAtSlot(entry.nodeName);
  if (happening?.kind !== 'Choice' || !isPartyAtNode(entry.nodeName)) return;
  happeningChoiceOpen(entry);
}

// Shown in the choice modal once a result is rolled.
export function happeningChoiceResultText(
  happening: HappeningContent,
  optionIndex: number,
  applied: HappeningChoiceApplied,
): string {
  const option = happening.options[optionIndex];
  const resultIndex = applied.result
    ? option.results.indexOf(applied.result)
    : -1;
  return contentText(
    happening,
    `options.${optionIndex}.results.${resultIndex}.description`,
  );
}

export function happeningChoiceRows(
  happening: HappeningContent,
): HappeningChoiceRow[] {
  const state = gamestate();
  return happening.options.map((option, optionIndex) => ({
    optionIndex,
    name: contentText(happening, `options.${optionIndex}.name`),
    costs: option.costs.map((cost) => ({
      content: getEntry<ItemContent>(cost.itemId),
      required: cost.required,
      owned: state.materials[cost.itemId]?.quantity ?? 0,
    })),
    canAfford: stateCanAffordCost(state, option.costs),
    hasRoom: happeningChoiceHasArmoryRoom(state, option),
  }));
}

export function happeningChoiceDropRows(
  drops: ResolvedDrop[],
): HappeningChoiceDropRow[] {
  return drops.flatMap((drop) => {
    const reward = rewardContentInfo(drop);
    const quantity = drop.kind === 'Item' ? drop.quantity : 1;
    return reward ? [{ reward, quantity }] : [];
  });
}
