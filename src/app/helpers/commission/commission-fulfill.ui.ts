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
import {
  commissionCanReroll,
  commissionRerollCost,
} from '@helpers/commission/commission-reroll';
import { getEntry } from '@helpers/content/content';
import { hasGold } from '@helpers/item/materials';
import { canPartyTravel, travelEtaSecondsTo } from '@helpers/hero/travel';
import { worldNodeCaravan } from '@helpers/world-node/world-nodes';
import type {
  CaravanContent,
  CommissionOfferContent,
  CommissionRowViewModel,
  CommissionSlotDisplay,
  WorldNodeEntry,
} from '@interfaces';

function commissionRerollDisplay(
  caravan: CaravanContent,
): Pick<CommissionSlotDisplay, 'rerollGoldCost' | 'canAffordReroll'> {
  const node = commissionState(caravan.id);
  if (!commissionCanReroll(caravan, node)) return {};

  const rerollGoldCost = commissionRerollCost(caravan, node);
  return { rerollGoldCost, canAffordReroll: hasGold(rerollGoldCost) };
}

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
    ...commissionRerollDisplay(caravan),
  };
}
