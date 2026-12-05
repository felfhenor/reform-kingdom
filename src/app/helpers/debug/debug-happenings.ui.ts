import { getEntriesByType, getEntry } from '@helpers/content/content';
import { defaultHappenings } from '@helpers/defaults';
import { happeningChoose } from '@helpers/happening/happening-choice.ui';
import { happeningSlotPick } from '@helpers/happening/happening-pick';
import { happeningClearFlagsInState } from '@helpers/happening/happening-slot';
import {
  happeningBlockedSlots,
  happeningFreeSlot,
  happeningSpawn,
} from '@helpers/happening/happening-spawn';
import { gamestate, updateGamestate } from '@helpers/state-game';
import { worldNodeByName } from '@helpers/world-node/world-nodes';
import type { HappeningContent, ItemContent } from '@interfaces';

function debugHappening(idOrName: string): HappeningContent | undefined {
  const happening = getEntry<HappeningContent>(idOrName);
  return happening?.__type === 'happening' ? happening : undefined;
}

// A slot name, or the name of a happening on the map.
function debugHappeningSlot(slotOrHappening: string): string | undefined {
  const happening = debugHappening(slotOrHappening);
  if (!happening) return slotOrHappening;

  return Object.entries(gamestate().happenings.active).find(
    ([, active]) => active.happeningId === happening.id,
  )?.[0];
}

// Ignores conditions and caps; a named slot also skips the visited-map check.
export function debugHappeningSpawn(
  happeningIdOrName: string,
  slotName?: string,
): string | undefined {
  const happening = debugHappening(happeningIdOrName);
  if (!happening) return undefined;

  const slot = slotName
    ? worldNodeByName(slotName)
    : happeningSlotPick(gamestate(), happening, happeningBlockedSlots());
  if (!slot) return undefined;

  happeningSpawn(happening, slot);
  return slot.nodeName;
}

// The party still has to be at the slot.
export async function debugHappeningChoose(
  slotOrHappening: string,
  optionIndex: number,
  resultIndex?: number,
): Promise<string> {
  const slotName = debugHappeningSlot(slotOrHappening);
  if (!slotName) return 'invalid';

  const applied = await happeningChoose(slotName, optionIndex, resultIndex);
  return applied?.outcome ?? 'invalid';
}

export function debugHappeningExpire(slotOrHappening: string): void {
  const slotName = debugHappeningSlot(slotOrHappening);
  if (slotName) happeningFreeSlot(slotName, false);
}

export function debugHappeningRollNow(): void {
  updateGamestate((state) => {
    state.happenings.nextRollTick = 1;
    return state;
  });
}

// Forgets one happening for this run (on the map, resolved or removed) so it can spawn again.
export function debugHappeningReset(happeningIdOrName: string): void {
  const happening = debugHappening(happeningIdOrName);
  if (!happening) return;

  updateGamestate((state) => {
    Object.entries(state.happenings.active).forEach(([slotName, active]) => {
      if (active.happeningId === happening.id) {
        happeningClearFlagsInState(state, happening.id);
        delete state.happenings.active[slotName];
      }
    });
    delete state.happenings.removed[happening.id];
    delete state.happenings.resolved[happening.id];
    delete state.happenings.cooldownUntil[happening.id];
    return state;
  });
}

// Every happening and held key item back to how a fresh run starts.
export function debugHappeningResetAll(): void {
  const keyItemIds = getEntriesByType<ItemContent>('item')
    .filter((item) => item.keyItem)
    .map((item) => item.id);

  updateGamestate((state) => {
    state.happenings = defaultHappenings();
    keyItemIds.forEach((itemId) => delete state.materials[itemId]);
    return state;
  });
}
