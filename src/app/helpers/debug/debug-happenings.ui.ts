import { getEntriesByType, getEntry } from '@helpers/content/content';
import { defaultHappenings } from '@helpers/defaults';
import { happeningSlotPick } from '@helpers/happening/happening-pick';
import {
  happeningBlockedSlots,
  happeningFreeSlot,
  happeningSpawn,
} from '@helpers/happening/happening-spawn';
import { gamestate, updateGamestate } from '@helpers/state-game';
import { worldNodeByName } from '@helpers/world-node/world-nodes';
import type { HappeningContent, ItemContent } from '@interfaces';

// Ignores conditions and caps; a named slot also skips the visited-map check.
export function debugHappeningSpawn(
  happeningIdOrName: string,
  slotName?: string,
): string | undefined {
  const happening = getEntry<HappeningContent>(happeningIdOrName);
  if (!happening) return undefined;

  const slot = slotName
    ? worldNodeByName(slotName)
    : happeningSlotPick(gamestate(), happening, happeningBlockedSlots());
  if (!slot) return undefined;

  happeningSpawn(happening, slot);
  return slot.nodeName;
}

export function debugHappeningExpire(slotName: string): void {
  happeningFreeSlot(slotName, false);
}

export function debugHappeningRollNow(): void {
  updateGamestate((state) => {
    state.happenings.nextRollTick = 1;
    return state;
  });
}

// Forgets one happening for this run (on the map, resolved or removed) so it can spawn again.
export function debugHappeningReset(happeningIdOrName: string): void {
  const happening = getEntry<HappeningContent>(happeningIdOrName);
  if (!happening) return;

  updateGamestate((state) => {
    Object.entries(state.happenings.active).forEach(([slotName, active]) => {
      if (active.happeningId === happening.id) {
        delete state.happenings.active[slotName];
      }
    });
    delete state.happenings.removed[happening.id];
    delete state.happenings.resolved[happening.id];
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
