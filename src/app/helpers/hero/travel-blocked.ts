import { categoryMessageLog } from '@helpers/combat/combat-log';
import { notifyWarning } from '@helpers/engine/notify';
import {
  setGamePlayView,
  worldCameraFocus,
  worldNodeBlockedPulse,
} from '@helpers/engine/ui';
import { happeningAtSlot } from '@helpers/happening/happening-slot';
import { t } from '@helpers/i18n/i18n';
import { nodeNameText } from '@helpers/i18n/i18n-content';
import { worldCurrentLocationState } from '@helpers/state-game';
import { worldNodeByName } from '@helpers/world-node/world-nodes';

// Camera targets are tiles on the loaded map; a stale toast for a cleared slot would pan to nothing.
export function travelBlockedLocate(blockedBy: string): void {
  const entry = worldNodeByName(blockedBy);
  const isOnPartyMap = entry?.mapName === worldCurrentLocationState().mapName;
  if (!entry || !isOnPartyMap || !happeningAtSlot(blockedBy)) return;

  setGamePlayView('world');
  worldCameraFocus(entry);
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
