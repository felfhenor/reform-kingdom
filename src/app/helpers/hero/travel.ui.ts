import { travelPartyBlockedReason } from '@helpers/hero/travel-party-blocked';
import { t } from '@helpers/i18n/i18n';
import { nodeNameText } from '@helpers/i18n/i18n-content';
import { canEnterGatherNode } from '@helpers/item/gathering';
import { travelRouteTo } from '@helpers/pathfinding/pathfinding-travel';
import { worldTravelState } from '@helpers/state-game';
import { worldNodeCaravanIsAvailable } from '@helpers/world-node/world-node-caravan.ui';
import { isWorldNodeGateOpen } from '@helpers/world-node/world-node-gate';
import {
  worldNodeCaravan,
  worldNodeGathering,
} from '@helpers/world-node/world-nodes';
import type { WorldNodeEntry } from '@interfaces';

function travelRouteBlockedReason(entry: WorldNodeEntry): string | undefined {
  if (!isWorldNodeGateOpen(entry)) return t('travel.gateClosed');

  const route = travelRouteTo(entry.nodeName);
  if (!route) return t('travel.noRoute');

  const travel = worldTravelState();
  const isTraveling = travel.status === 'Traveling';
  const isOnTheWay =
    isTraveling && travel.destinationNodeName === route.nodeName;
  const canSetOff = route.path.length > 0 || (isTraveling && !route.blockedBy);
  if (canSetOff && !isOnTheWay) return undefined;

  if (route.blockedBy) {
    return t('travel.thePathIsBlocked', {
      destinationNodeName: nodeNameText(entry.nodeName),
      blockedBy: nodeNameText(route.blockedBy),
    });
  }
  return isOnTheWay ? t('travel.alreadyOnTheWay') : t('travel.alreadyHere');
}

function travelNodeBlockedReason(entry: WorldNodeEntry): string | undefined {
  if (!canEnterGatherNode(entry.nodeName)) {
    return t('travel.heroesNeedLevel', {
      level: worldNodeGathering(entry)?.levelRange.min ?? 0,
    });
  }
  return worldNodeCaravan(entry) && !worldNodeCaravanIsAvailable(entry)
    ? t('panelMapNode.noTradersAreAvailable')
    : undefined;
}

export function travelBlockedReason(entry: WorldNodeEntry): string | undefined {
  return (
    travelRouteBlockedReason(entry) ??
    travelPartyBlockedReason() ??
    travelNodeBlockedReason(entry)
  );
}

export function travelCanStartTo(entry: WorldNodeEntry): boolean {
  return travelBlockedReason(entry) === undefined;
}
