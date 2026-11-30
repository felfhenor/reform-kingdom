import { eligibleCommissionOffers } from '@helpers/commission/commission-requirement';
import { mostRecentCommissionResetAt } from '@helpers/commission/commission-reset';
import { commissionBuildNode } from '@helpers/commission/commission-tick';
import { goldCoinId, spendGold } from '@helpers/item/materials';
import type {
  CaravanContent,
  CommissionNodeState,
  GameState,
} from '@interfaces';

export function commissionRerollsToday(
  node: CommissionNodeState | undefined,
  now = Date.now(),
): number {
  return node?.rerollResetAt === mostRecentCommissionResetAt(now)
    ? (node.rerollCount ?? 0)
    : 0;
}

export function commissionRerollCost(
  caravan: CaravanContent,
  node: CommissionNodeState | undefined,
  now = Date.now(),
): number {
  const { goldCost, costMultiplier } = caravan.commissionReroll;
  return Math.ceil(
    goldCost * costMultiplier ** commissionRerollsToday(node, now),
  );
}

// An unfulfilled starting commission is protected so a new game always opens on the easy one.
export function commissionCanReroll(
  caravan: CaravanContent,
  node: CommissionNodeState | undefined,
): boolean {
  if (!node?.commissionOfferId) return false;
  if (node.isStartingCommission && !node.completed) return false;

  return eligibleCommissionOffers(caravan.commissionOffers).length > 0;
}

export function applyCommissionReroll(
  state: GameState,
  caravan: CaravanContent,
  now: number,
): boolean {
  const current = state.world.commissions[caravan.id];
  if (!commissionCanReroll(caravan, current)) return false;

  const cost = commissionRerollCost(caravan, current, now);
  if ((state.materials[goldCoinId()]?.quantity ?? 0) < cost) return false;

  const next = commissionBuildNode(
    caravan,
    now,
    false,
    current.commissionOfferId,
  );
  if (!next) return false;

  spendGold(state, cost);
  state.world.commissions[caravan.id] = {
    ...next,
    rerollCount: commissionRerollsToday(current, now) + 1,
    rerollResetAt: mostRecentCommissionResetAt(now),
  };
  return true;
}
