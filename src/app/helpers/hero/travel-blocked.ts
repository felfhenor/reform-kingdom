import { categoryMessageLog } from '@helpers/combat/combat-log';
import { notifyWarning } from '@helpers/engine/notify';
import { worldNodeBlockedPulse, worldNodeLocate } from '@helpers/engine/ui';
import {
  happeningAtSlot,
  isRandomEventSlot,
} from '@helpers/happening/happening-slot';
import { t } from '@helpers/i18n/i18n';
import { nodeNameText } from '@helpers/i18n/i18n-content';
import { worldCurrentLocationState } from '@helpers/state-game';
import { worldNodeByName } from '@helpers/world-node/world-nodes';

// A stale toast for a cleared slot would pan to nothing.
export function travelBlockedLocate(blockedBy: string): void {
  const entry = worldNodeByName(blockedBy);
  if (!entry || (isRandomEventSlot(entry) && !happeningAtSlot(blockedBy))) {
    return;
  }

  worldNodeLocate(entry);
  worldNodeBlockedPulse(blockedBy);
}

export function travelReportBlocked(
  destinationNodeName: string,
  blockedBy: string,
): void {
  const message = t('travel.thePathIsBlocked', {
    destinationNodeName: nodeNameText(destinationNodeName),
    blockedBy: nodeNameText(blockedBy),
  });
  categoryMessageLog('Travel', worldCurrentLocationState().mapName, message);
  notifyWarning(message, () => travelBlockedLocate(blockedBy));
  worldNodeBlockedPulse(blockedBy);
}
