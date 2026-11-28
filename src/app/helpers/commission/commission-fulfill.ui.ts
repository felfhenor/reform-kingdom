import { contentName } from '@helpers/i18n/i18n-content';
import {
  isCaravanDiscovered,
  isPartyAtCaravan,
} from '@helpers/caravan/caravan';
import {
  commissionCanFulfill,
  commissionExists,
  commissionRequirementEntries,
  commissionRewards,
  commissionState,
} from '@helpers/commission/commission-fulfill';
import { getEntry } from '@helpers/content/content';
import { canPartyTravel, travelEtaSecondsTo } from '@helpers/hero/travel';
import { worldNodeCaravan } from '@helpers/world-node/world-nodes';
import type {
  CommissionOfferContent,
  CommissionRowViewModel,
  WorldNodeEntry,
} from '@interfaces';

export function commissionRowViewModel(
  entry: WorldNodeEntry,
): CommissionRowViewModel | undefined {
  const caravan = worldNodeCaravan(entry);
  if (
    !caravan ||
    !isCaravanDiscovered(caravan.id) ||
    !commissionExists(caravan.id)
  )
    return undefined;

  return {
    caravanId: caravan.id,
    nodeName: entry.nodeName,
    title: contentName(caravan),
    commission: getEntry<CommissionOfferContent>(
      commissionState(caravan.id)?.commissionOfferId ?? '',
    ),
    requirementEntries: commissionRequirementEntries(caravan.id),
    rewards: commissionRewards(caravan.id),
    canFulfill: commissionCanFulfill(caravan.id),
    completed: !!commissionState(caravan.id)?.completed,
    isPartyHere: isPartyAtCaravan(caravan.id),
    canTravel: canPartyTravel(),
    travelEtaSeconds: travelEtaSecondsTo(entry.nodeName),
  };
}
