import { getEntry } from '@helpers/content/content';
import { happeningSlotPick } from '@helpers/happening/happening-pick';
import {
  happeningBlockedSlots,
  happeningFreeSlot,
  happeningSpawn,
} from '@helpers/happening/happening-spawn';
import { gamestate, updateGamestate } from '@helpers/state-game';
import { worldNodeByName } from '@helpers/world-node/world-nodes';
import type { HappeningContent } from '@interfaces';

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
