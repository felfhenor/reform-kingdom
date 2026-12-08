import { ledgerMark } from '@felfhenor/core';
import { categoryMessageLog } from '@helpers/combat/combat-log';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { desktopNotify } from '@helpers/engine/desktop-notify';
import { notifySuccess } from '@helpers/engine/notify';
import { timerTicksElapsed } from '@helpers/engine/timer';
import {
  happeningAtSlot,
  happeningClearFlagsInState,
  happeningResolveInState,
  happeningStartCooldownInState,
} from '@helpers/happening/happening-slot';
import { t } from '@helpers/i18n/i18n';
import { contentName, contentText } from '@helpers/i18n/i18n-content';
import { regionNameForMap } from '@helpers/lore/region-intro';
import { randomEventSlotMapName } from '@helpers/maps';
import { gamestate, updateGamestate } from '@helpers/state-game';
import { worldNodeAt } from '@helpers/world-node/world-nodes';
import type { HappeningContent, WorldNodeEntry } from '@interfaces';

function happeningAnnounce(
  happening: HappeningContent,
  slot: WorldNodeEntry,
): void {
  const announcement = contentText(happening, 'announcement');
  if (!announcement) return;

  const text = t('happening.announcement', {
    announcement,
    region: regionNameForMap(slot.mapName),
  });
  notifySuccess(text);
  desktopNotify({
    category: 'Alerts',
    title: contentName(happening),
    body: text,
  });
}

export function happeningSpawn(
  happening: HappeningContent,
  slot: WorldNodeEntry,
): void {
  const spawnedAtTick = timerTicksElapsed();
  updateGamestate((state) => {
    state.happenings.active[slot.nodeName] = {
      happeningId: happening.id,
      spawnedAtTick,
    };
    return state;
  });
  happeningLogSpawn(happening, slot);
}

export function happeningLogSpawn(
  happening: HappeningContent,
  slot: WorldNodeEntry,
): void {
  categoryMessageLog(
    'Travel',
    slot.mapName,
    contentText(happening, 'announcement') ||
      t('happening.appeared', { name: contentName(happening) }),
  );
  happeningAnnounce(happening, slot);
  analyticsSendDesignEvent(
    `World:Happening:Spawn:${analyticsSafeSegment(happening.name)}`,
  );
}

export function happeningLogLeave(
  happening: HappeningContent,
  slotName: string,
): void {
  const message = contentText(happening, 'leaveMessage');
  const mapName = randomEventSlotMapName(slotName);
  if (!message || !mapName) return;

  categoryMessageLog('Travel', mapName, message);
}

// Leaving unbeaten (expiry, or no longer unlocked) logs its leave message.
export function happeningFreeSlot(slotName: string, remove: boolean): void {
  const happening = happeningAtSlot(slotName);
  updateGamestate((state) => {
    const active = state.happenings.active[slotName];
    if (!active) return state;

    happeningClearFlagsInState(state, active.happeningId);
    if (remove) ledgerMark(state.happenings.removed, active.happeningId);
    else happeningStartCooldownInState(state, active.happeningId);

    delete state.happenings.active[slotName];
    return state;
  });
  if (happening) happeningLogLeave(happening, slotName);
}

// Clearing a happening's encounter ends it for the run.
export function happeningResolveAtSlot(
  slotName: string,
): HappeningContent | undefined {
  const happening = happeningAtSlot(slotName);
  if (!happening) return undefined;

  updateGamestate((state) => {
    happeningResolveInState(state, slotName);
    return state;
  });
  happeningSendComplete(happening);
  return happening;
}

export function happeningLeaveAfterTrade(
  happening: HappeningContent,
  slotName: string,
): void {
  happeningLogLeave(happening, slotName);
  happeningSendComplete(happening);
}

export function happeningSendComplete(happening: HappeningContent): void {
  analyticsSendDesignEvent(
    `World:Happening:Complete:${analyticsSafeSegment(happening.name)}`,
  );
}

// Slots the party stands on or is walking through, so nothing appears underfoot mid-trip.
export function happeningBlockedSlots(): Set<string> {
  const { world } = gamestate();
  const tiles = [world.currentLocation, ...world.travel.path];
  const names = tiles
    .map((tile) => worldNodeAt(tile.mapName, tile.x, tile.y)?.nodeName)
    .filter((name): name is string => !!name);

  if (world.travel.destinationNodeName) {
    names.push(world.travel.destinationNodeName);
  }
  return new Set(names);
}
