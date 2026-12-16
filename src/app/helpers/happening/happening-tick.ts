import { ledgerHas, ledgerMark } from '@felfhenor/core';
import {
  HAPPENING_FIRST_VISIT_PICKS,
  HAPPENING_ROLL_INTERVAL_TICKS,
} from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import { timerTicksElapsed } from '@helpers/engine/timer';
import { happeningConditionsMet } from '@helpers/happening/happening-condition';
import {
  happeningsAll,
  happeningTicksLeft,
  isHappeningRemovedBy,
  isHappeningTimed,
  isHappeningTriggered,
} from '@helpers/happening/happening-content';
import {
  happeningMayUseSlot,
  happeningPlaceableMaps,
  happeningRarityWeight,
  happeningSlotPick,
  happeningSlotPickOnMap,
  happeningTimedPick,
  happeningTriggeredSlotPick,
  isHappeningAvailable,
} from '@helpers/happening/happening-pick';
import {
  happeningBlockedSlots,
  happeningFreeSlot,
  happeningSpawn,
} from '@helpers/happening/happening-spawn';
import { rngChoiceWeighted } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import { gamestate, updateGamestate } from '@helpers/state-game';
import { isPartyAtNode } from '@helpers/world';
import { worldNodesOfType } from '@helpers/world-node/world-nodes';
import type {
  HappeningContent,
  HappeningId,
  WorldNodeEntry,
} from '@interfaces';

// Held while the party fights there, is headed there or stands there, so nothing vanishes mid-visit.
function isHappeningHeld(slotName: string): boolean {
  const { world } = gamestate();
  return (
    isPartyAtNode(slotName) ||
    world.combat?.locationName === slotName ||
    world.travel.destinationNodeName === slotName
  );
}

// Removed this run, or a merchant whose conditions no longer hold (e.g. its key item was sold elsewhere).
function isHappeningStale(happening: HappeningContent): boolean {
  return (
    isHappeningRemovedBy(
      gamestate().globalEffectSums.removedWorldNodeTypes,
      happening,
    ) ||
    (happening.kind === 'Exchange' &&
      !happeningConditionsMet(gamestate(), [
        ...happening.unlockConditions,
        ...happening.spawnConditions,
      ]))
  );
}

function happeningsExpire(now: number): Set<HappeningId> {
  const expired = new Set<HappeningId>();

  Object.entries(gamestate().happenings.active).forEach(
    ([slotName, active]) => {
      const happening = getEntry<HappeningContent>(active.happeningId);
      if (happening && isHappeningHeld(slotName)) return;

      const timedOut =
        !!happening && happeningTicksLeft(happening, active, now) === 0;
      if (happening && !timedOut && !isHappeningStale(happening)) return;

      expired.add(active.happeningId);
      const removed =
        !happening || (timedOut && happening.onExpire === 'Remove');
      happeningFreeSlot(slotName, removed);
    },
  );

  return expired;
}

function happeningCandidates(
  skip: Set<HappeningId>,
  filter: (happening: HappeningContent) => boolean,
): HappeningContent[] {
  const state = gamestate();
  return happeningsAll().filter(
    (happening) =>
      !skip.has(happening.id) &&
      filter(happening) &&
      isHappeningAvailable(state, happening),
  );
}

function isSlotEvictable(
  happening: HappeningContent,
  entry: WorldNodeEntry,
  blocked: Set<string>,
): boolean {
  const { happenings, discoveredMaps } = gamestate();
  const active = happenings.active[entry.nodeName];
  const occupant = active
    ? getEntry<HappeningContent>(active.happeningId)
    : undefined;
  return (
    !!occupant &&
    isHappeningTimed(occupant) &&
    occupant.lifetime > 0 &&
    happening.maps.includes(entry.mapName) &&
    ledgerHas(discoveredMaps, entry.mapName) &&
    happeningMayUseSlot(happening, entry) &&
    !blocked.has(entry.nodeName) &&
    !isHappeningHeld(entry.nodeName)
  );
}

// A full map sends a timed pool happening back to the pool, so a triggered one never waits on a slot.
function happeningEvictFor(
  happening: HappeningContent,
  blocked: Set<string>,
): WorldNodeEntry | undefined {
  if (happening.spawnInPlace) return undefined;
  const slot = rngChoiceWeighted(
    worldNodesOfType('RandomEvent').filter((entry) =>
      isSlotEvictable(happening, entry, blocked),
    ),
    () => 1,
    rngRun('happening'),
  );
  if (slot) happeningFreeSlot(slot.nodeName, false);
  return slot;
}

function happeningsSpawnTriggered(skip: Set<HappeningId>): void {
  const blocked = happeningBlockedSlots();
  happeningCandidates(skip, isHappeningTriggered).forEach((happening) => {
    if (!happeningConditionsMet(gamestate(), happening.spawnConditions)) return;

    const slot =
      happeningTriggeredSlotPick(gamestate(), happening, blocked) ??
      happeningEvictFor(happening, blocked);
    if (slot) happeningSpawn(happening, slot);
  });
}

function happeningsSpawnFirstVisitOn(
  mapName: string,
  skip: Set<HappeningId>,
): void {
  const blocked = happeningBlockedSlots();
  let candidates = happeningCandidates(
    skip,
    (happening) => happening.firstVisit && happening.maps.includes(mapName),
  );

  let placed = 0;
  while (placed < HAPPENING_FIRST_VISIT_PICKS) {
    const happening = rngChoiceWeighted(
      candidates,
      happeningRarityWeight,
      rngRun('happening'),
    );
    if (!happening) return;

    candidates = candidates.filter((other) => other !== happening);
    const slot = happeningSlotPickOnMap(
      gamestate(),
      happening,
      mapName,
      blocked,
    );
    if (!slot) continue;

    happeningSpawn(happening, slot);
    placed++;
  }
}

function happeningsSpawnFirstVisit(skip: Set<HappeningId>): void {
  const { discoveredMaps, happenings } = gamestate();
  Object.keys(discoveredMaps)
    .filter((mapName) => !ledgerHas(happenings.firstVisitDoneMaps, mapName))
    .forEach((mapName) => {
      happeningsSpawnFirstVisitOn(mapName, skip);
      updateGamestate((state) => {
        ledgerMark(state.happenings.firstVisitDoneMaps, mapName);
        return state;
      });
    });
}

function happeningsRollTimed(now: number, skip: Set<HappeningId>): void {
  const { nextRollTick } = gamestate().happenings;
  if (nextRollTick > 0 && now < nextRollTick) return;

  updateGamestate((state) => {
    state.happenings.nextRollTick =
      Math.max(nextRollTick, now) + HAPPENING_ROLL_INTERVAL_TICKS;
    return state;
  });
  if (nextRollTick === 0) return;

  const blocked = happeningBlockedSlots();
  const state = gamestate();
  const candidates = happeningCandidates(skip, isHappeningTimed).filter(
    (happening) => happeningPlaceableMaps(state, happening, blocked).length > 0,
  );
  const happening = happeningTimedPick(candidates);
  const slot = happening
    ? happeningSlotPick(state, happening, blocked)
    : undefined;
  if (happening && slot) happeningSpawn(happening, slot);
}

export function happeningsProcessTick(): void {
  const now = timerTicksElapsed();
  const expired = happeningsExpire(now);

  happeningsSpawnTriggered(expired);
  happeningsSpawnFirstVisit(expired);
  happeningsRollTimed(now, expired);
}
