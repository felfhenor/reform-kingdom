import { categoryMessageLog } from '@helpers/combat/combat-log';
import {
  buildCommissionRequirementEntries,
  commissionRequirementsSatisfied,
} from '@helpers/commission/commission-requirement';
import { RAID_BUYOFF_REPUTATION_AMOUNT } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { i18nLabels, t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { updateGamestate, worldCombatState } from '@helpers/state-game';
import {
  applyRaidBuyoff,
  raidBuyoffCost,
} from '@helpers/town/raid/town-raid-buyoff';
import { townReputationGainAndRefresh } from '@helpers/town/reputation/town-reputation-grant';
import { isPartyAtTown } from '@helpers/town/town-visit';
import type {
  CommissionRequirement,
  CostItem,
  TownContent,
  TownId,
  TownRaidBuyoffKind,
  TownRaidBuyoffOption,
} from '@interfaces';

const RAID_BUYOFF_LABELS: Record<TownRaidBuyoffKind, string> = i18nLabels(
  'townRaid.buyoffLabel',
  ['Tribute', 'Fortify'],
);

const RAID_BUYOFF_LOG_MESSAGES: Record<
  TownRaidBuyoffKind,
  (townName: string) => string
> = {
  Tribute: (townName) => t('townRaidBuyoff.youPaidTributeTo', { townName }),
  Fortify: (townName) =>
    t('townRaidBuyoff.youFortifiedLeadingTo', { townName }),
};

function raidBuyoffBlockedReason(
  town: TownContent,
  kind: TownRaidBuyoffKind,
  cost: CommissionRequirement[],
): string | undefined {
  if (!isPartyAtTown(town.id)) return t('travel.notHere');
  if (worldCombatState()?.raidTownId === town.id) return t('travel.inCombat');
  if (commissionRequirementsSatisfied(cost)) return undefined;
  return kind === 'Tribute'
    ? t('slotCommission.notEnoughGold')
    : t('worldNodeDevelopment.notEnoughMaterials');
}

export function raidBuyoffOptions(town: TownContent): TownRaidBuyoffOption[] {
  return (Object.keys(RAID_BUYOFF_LABELS) as TownRaidBuyoffKind[])
    .map((kind) => ({ kind, cost: raidBuyoffCost(town, kind) }))
    .filter(({ cost }) => cost.length > 0)
    .map(({ kind, cost }) => ({
      kind,
      label: RAID_BUYOFF_LABELS[kind],
      requirementEntries: buildCommissionRequirementEntries(cost).map(
        (req) => ({
          itemId: req.content?.id,
          required: req.quantity,
        }),
      ) as CostItem[],
      blockedReason: raidBuyoffBlockedReason(town, kind, cost),
    }));
}

// Fast path only - the cost is re-rolled and re-validated against live state inside the callback.
export async function raidBuyoff(
  townId: TownId,
  kind: TownRaidBuyoffKind,
): Promise<boolean> {
  const town = getEntry<TownContent>(townId);
  if (!town || !isPartyAtTown(townId)) return false;

  let paid = false;

  await updateGamestate((state) => {
    const expiresAtTick =
      state.world.towns[townId]?.raidEngageWindowExpiresAtTick;
    // The loss only lands on the next raid check, so an expired window must not be buyable in the gap.
    if (expiresAtTick === undefined || state.clock.numTicks >= expiresAtTick) {
      return state;
    }
    // The telegraph stays up during the fight, so buying off mid-fight would dodge a loss and still win.
    if (state.world.combat?.raidTownId === townId) return state;

    const cost = raidBuyoffCost(town, kind, state);
    if (cost.length === 0 || !commissionRequirementsSatisfied(cost, state)) {
      return state;
    }

    applyRaidBuyoff(state, townId, cost, state.clock.numTicks);
    paid = true;
    return state;
  });

  if (!paid) return false;

  analyticsSendDesignEvent(
    `Town:Raid:${kind}:${analyticsSafeSegment(town.name)}`,
  );
  categoryMessageLog(
    'Raid',
    town.name,
    RAID_BUYOFF_LOG_MESSAGES[kind](contentName(town)),
  );
  await townReputationGainAndRefresh(
    townId,
    RAID_BUYOFF_REPUTATION_AMOUNT,
    'RaidBuyoff',
  );

  return true;
}
