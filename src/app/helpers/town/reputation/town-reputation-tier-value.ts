import {
  townReputationTier,
  townReputationTierMultiplier,
} from '@helpers/town/reputation/town-reputation';
import type { GameState, TownId, TownReputationTierValue } from '@interfaces';

// Highest listed tier at or below `tier`, so a table can skip tiers.
export function townReputationTierValueAt(
  tier: number,
  tiers: TownReputationTierValue[],
): number {
  const table: Partial<Record<number, number>> = {};
  tiers.forEach((entry) => {
    table[entry.tier] = entry.value;
  });

  return townReputationTierMultiplier(tier, table) ?? 0;
}

// Shared resolution for any per-town TownReputationTierValue[] knob (crafting queue size, shop item cap, ...).
export function townReputationTierValueResolve(
  townId: TownId,
  tiers: TownReputationTierValue[],
  state?: GameState,
): number {
  return townReputationTierValueAt(townReputationTier(townId, state), tiers);
}
