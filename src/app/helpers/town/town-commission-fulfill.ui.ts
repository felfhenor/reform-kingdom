import { commissionRequirementsSatisfied } from '@helpers/commission/commission-requirement';
import {
  commissionLogTurnIn,
  spendCommissionRequirements,
} from '@helpers/commission/commission-turn-in';
import { getEntry } from '@helpers/content/content';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { canPartyTravel, travelEtaSecondsTo } from '@helpers/hero/travel';
import { i18nNumber, t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { updateGamestate } from '@helpers/state-game';
import { townReputationGainAndRefresh } from '@helpers/town/reputation/town-reputation-grant';
import {
  commissionSlots,
  townCommissionCanFulfill,
  townCommissionReputationReward,
  townCommissionRequirementEntries,
} from '@helpers/town/town-commission-fulfill';
import { depositCommissionRequirementsToTown } from '@helpers/town/town-materials';
import { isPartyAtTown } from '@helpers/town/town-visit';
import { worldNodeTown } from '@helpers/world-node/world-nodes';
import type {
  CommissionOfferContent,
  ResolvedDrop,
  TownCommissionRowViewModel,
  TownCommissionSlotId,
  TownCommissionSlotState,
  TownContent,
  TownId,
  WorldNodeEntry,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

// Persistence lives on the town's own authored commission-slot entry, not on the shared offer content.
function isSlotPersistent(
  town: TownContent,
  slot: TownCommissionSlotState,
): boolean {
  return town.defense.quests.commissions.some(
    (entry) =>
      entry.commissionOfferId === slot.commissionOfferId &&
      entry.persistent === true,
  );
}

// Every active slot becomes its own row - unlike a caravan (always exactly one live commission), a town can have several at once.
// Persistent slots (always-available, e.g. a standing gold-for-reputation offer) sort first.
export function townCommissionRowViewModels(
  entry: WorldNodeEntry,
): TownCommissionRowViewModel[] {
  const town = worldNodeTown(entry);
  if (!town) return [];

  const isPartyHere = isPartyAtTown(town.id);
  const canTravel = canPartyTravel();
  const travelEtaSeconds = travelEtaSecondsTo(entry.nodeName);

  return sortBy(
    [...commissionSlots(town.id)],
    (slot: TownCommissionSlotState) => -isSlotPersistent(town, slot),
  ).map((slot) => ({
    townId: town.id,
    slotId: slot.id,
    nodeName: entry.nodeName,
    title: contentName(town),
    requirementEntries: townCommissionRequirementEntries(town.id, slot.id),
    rewards: [],
    reputationReward: townCommissionReputationReward(town.id, slot.id),
    canFulfill: townCommissionCanFulfill(town.id, slot.id),
    completed: false,
    isPartyHere,
    canTravel,
    travelEtaSeconds,
    commission: getEntry<CommissionOfferContent>(slot.commissionOfferId),
  }));
}

// Fast path only - the check is repeated against live state inside the callback, since updateGamestate commits asynchronously.
export async function townCommissionFulfill(
  townId: TownId,
  slotId: TownCommissionSlotId,
): Promise<ResolvedDrop[] | undefined> {
  if (!townCommissionCanFulfill(townId, slotId) || !isPartyAtTown(townId)) {
    return undefined;
  }

  const townData = getEntry<TownContent>(townId);
  if (!townData) return undefined;

  let fulfilled = false;
  let offerName: string | undefined;
  let reputationAmount = 0;

  await updateGamestate((s) => {
    const slot = s.world.towns[townId]?.commissionSlots.find(
      (entry) => entry.id === slotId,
    );
    if (!slot || !commissionRequirementsSatisfied(slot.requirements, s)) {
      return s;
    }

    const offer = getEntry<CommissionOfferContent>(slot.commissionOfferId);
    offerName = offer?.name;
    reputationAmount = townCommissionReputationReward(townId, slotId, s);

    spendCommissionRequirements(s, slot.requirements);
    depositCommissionRequirementsToTown(s, townId, slot.requirements);

    if (!isSlotPersistent(townData, slot)) {
      const target = s.world.towns[townId];
      target.commissionSlots = target.commissionSlots.filter(
        (entry) => entry.id !== slotId,
      );
    }

    fulfilled = true;

    return s;
  });

  if (fulfilled) {
    const gained = await townReputationGainAndRefresh(
      townId,
      reputationAmount,
      'Commission',
    );
    if (offerName) {
      commissionLogTurnIn(
        offerName,
        gained > 0
          ? [
              {
                html: t('townCommissionFulfill.reputationWith', {
                  gained: i18nNumber(gained),
                  name: contentName(townData),
                }),
              },
            ]
          : [],
      );
      analyticsSendDesignEvent(
        `Town:Commission:Fulfill:${analyticsSafeSegment(offerName)}`,
      );
    }
  }
  // Towns pay reputation only, so there are no drops to hand back.
  return fulfilled ? [] : undefined;
}
