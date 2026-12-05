import { recordPrune } from '@felfhenor/core';
import { contentExists } from '@helpers/content/content';
import { getMap } from '@helpers/maps';
import { worldNodeByName } from '@helpers/world-node/world-nodes';
import type { GameStateHappenings } from '@interfaces';

export function pruneInvalidHappenings(
  happenings: GameStateHappenings,
): GameStateHappenings {
  return {
    ...happenings,
    active: recordPrune(
      happenings.active,
      (slotName) =>
        worldNodeByName(slotName)?.nodeData.type === 'RandomEvent' &&
        contentExists(happenings.active[slotName].happeningId),
    ),
    removed: recordPrune(happenings.removed, contentExists),
    resolved: recordPrune(happenings.resolved, contentExists),
    cooldownUntil: recordPrune(happenings.cooldownUntil, contentExists),
    flagSlots: recordPrune(
      happenings.flagSlots,
      (flag) =>
        worldNodeByName(happenings.flagSlots[flag])?.nodeData.type ===
        'RandomEvent',
    ),
    firstVisitDoneMaps: recordPrune(
      happenings.firstVisitDoneMaps,
      (mapName) => !!getMap(mapName),
    ),
    toll:
      worldNodeByName(happenings.toll?.slotName ?? '')?.nodeData.type ===
      'RandomEvent'
        ? happenings.toll
        : undefined,
  };
}
