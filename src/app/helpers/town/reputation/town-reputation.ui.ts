import { TOWN_HOME_MIN_REPUTATION_TIER } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import {
  globalEffectEffectDescription,
  signedNumber,
} from '@helpers/hero/global-effect-state';
import { t } from '@helpers/i18n/i18n';
import { globalEffectSumsState } from '@helpers/state-game';
import {
  TOWN_REPUTATION_THRESHOLDS,
  townReputation,
  townReputationTier,
  townReputationTierForAmount,
  townReputationTierMultiplier,
  townReputationTierName,
} from '@helpers/town/reputation/town-reputation';
import { townReputationBuffEffects } from '@helpers/town/reputation/town-reputation-buff';
import { townReputationTierValueAt } from '@helpers/town/reputation/town-reputation-tier-value';
import { TOWN_COMMISSION_SLOT_COUNTS } from '@helpers/town/town-commission-generate';
import type {
  I18nKey,
  TownContent,
  TownId,
  TownReputationDisplay,
  TownReputationTierValue,
} from '@interfaces';

export function townReputationDisplay(townId: TownId): TownReputationDisplay {
  const reputation = townReputation(townId);
  const tier = townReputationTierForAmount(reputation);
  const nextTier = tier < 4 ? tier + 1 : undefined;

  return {
    reputation,
    tierName: townReputationTierName(tier),
    isMaxed: tier >= 4,
    nextThreshold:
      nextTier !== undefined ? TOWN_REPUTATION_THRESHOLDS[nextTier] : undefined,
    nextTierName:
      nextTier !== undefined ? townReputationTierName(nextTier) : undefined,
  };
}

function gainLine(key: I18nKey, gain: number): string[] {
  return gain > 0 ? [t(key, { signed: signedNumber(gain) })] : [];
}

function tierValueGain(tier: number, tiers: TownReputationTierValue[]): number {
  return (
    townReputationTierValueAt(tier, tiers) - townReputationTierValueAt(0, tiers)
  );
}

function townReputationBuffLines(town: TownContent, tier: number): string[] {
  const buff = town.reputation.buff.tiers.find((b) => b.tier === tier);
  return buff
    ? townReputationBuffEffects(buff).map(globalEffectEffectDescription)
    : [];
}

// Gains over Neutral, so each line is what renown adds at the current tier.
export function townReputationPerks(townId: TownId): string[] {
  const town = getEntry<TownContent>(townId);
  if (!town) return [];

  const tier = townReputationTier(townId);
  const slotGain =
    (townReputationTierMultiplier(tier, TOWN_COMMISSION_SLOT_COUNTS) ?? 0) -
    TOWN_COMMISSION_SLOT_COUNTS[0];
  const shopGain = globalEffectSumsState().townShopNoEquipment
    ? 0
    : tierValueGain(tier, town.traders.sellItemCount);

  return [
    ...townReputationBuffLines(town, tier),
    ...gainLine('townReputationPerk.commissionSlots', slotGain),
    ...gainLine(
      'townReputationPerk.craftQueue',
      tierValueGain(tier, town.crafting.maxQueueSize),
    ),
    ...gainLine('townReputationPerk.shopItems', shopGain),
    ...(tier >= TOWN_HOME_MIN_REPUTATION_TIER
      ? [t('townReputationPerk.canSetHome')]
      : []),
  ];
}
