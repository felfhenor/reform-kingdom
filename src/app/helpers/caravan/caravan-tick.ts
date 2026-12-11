import { caravanBusyTraderIds } from '@helpers/caravan/caravan';
import { caravanTradeUnlockOwned } from '@helpers/caravan/caravan-trade-quantity';
import { caravanEligibleTraders } from '@helpers/caravan/caravan-trader-goods';
import { caravanTradesForRun } from '@helpers/chaos/chaos-rows';
import { ACTIVE_TRADE_COUNT } from '@helpers/config';
import { timerTicksElapsed } from '@helpers/engine/timer';
import { newCurseFreeEquipmentItem } from '@helpers/item/equipment';
import { rngChoice, rngUniform } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import {
  globalEffectSumsState,
  updateGamestate,
  worldCaravansState,
} from '@helpers/state-game';
import {
  worldNodeCaravan,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type {
  CaravanContent,
  CaravanNodeState,
  CaravanTraderContent,
  CaravanTraderId,
  EquipmentItem,
} from '@interfaces';
import { sumBy } from 'es-toolkit/compat';

function isDueForRegeneration(
  content: CaravanContent,
  state: CaravanNodeState | undefined,
  nowTick: number,
): boolean {
  if (!state) return true;
  return nowTick - state.generatedAtTick >= content.traderResetTime;
}

// Picks a weighted-random sample of up to `count` items without replacement.
export function caravanWeightedSample<T extends { weight: number }>(
  items: T[],
  count: number,
): T[] {
  const pool = [...items];
  const picked: T[] = [];

  while (pool.length > 0 && picked.length < count) {
    const totalWeight = sumBy(pool, (item) => item.weight);
    if (totalWeight <= 0) break;

    let roll = rngUniform(rngRun('caravan')) * totalWeight;
    const index = pool.findIndex((item) => (roll -= item.weight) <= 0);

    picked.push(...pool.splice(index === -1 ? pool.length - 1 : index, 1));
  }

  return picked;
}

// A different trader than last cycle, unless only one is eligible - in
// which case it's reused. Traders already staffing another camp right now
// are excluded so the same merchant can never be in two camps at once.
function pickTrader(
  content: CaravanContent,
  previousTraderId: CaravanTraderId | undefined,
  busyTraderIds: Set<CaravanTraderId>,
): CaravanTraderContent | undefined {
  const eligible = caravanEligibleTraders(content).filter(
    (trader) => !busyTraderIds.has(trader.id),
  );
  if (eligible.length <= 1) return eligible[0];

  const candidates = eligible.filter(
    (trader) => trader.id !== previousTraderId,
  );
  const pool = candidates.length > 0 ? candidates : eligible;
  return rngChoice(pool, rngRun('caravan'));
}

// A one-time sell is retired from the rotation once owned.
function pickActiveTradeIndices(trader: CaravanTraderContent): number[] {
  const eligible = caravanTradesForRun(trader.trades)
    .map((trade, index) => ({ index, weight: trade.weight, trade }))
    .filter(({ trade }) => !caravanTradeUnlockOwned(trade))
    .filter(
      ({ trade }) =>
        !trade.recipeId || !globalEffectSumsState().tradeskillsDisabled,
    );

  return caravanWeightedSample(eligible, ACTIVE_TRADE_COUNT).map(
    (entry) => entry.index,
  );
}

// Pre-rolls a specific equipment instance (affixes included) for every active
// equipment-sell trade, so the trade preview matches what a purchase grants.
function rollEquipmentForActiveTrades(
  trader: CaravanTraderContent,
  activeTradeIndices: number[],
): Partial<Record<number, EquipmentItem>> {
  const rolled: Partial<Record<number, EquipmentItem>> = {};

  activeTradeIndices.forEach((index) => {
    const trade = caravanTradesForRun(trader.trades)[index];
    if (trade?.type === 'sell' && trade.equipmentId) {
      rolled[index] = newCurseFreeEquipmentItem(trade.equipmentId);
    }
  });

  return rolled;
}

function regenerateCaravanNode(
  content: CaravanContent,
  previousState: CaravanNodeState | undefined,
  nowTick: number,
): void {
  const busyTraderIds = caravanBusyTraderIds(content.id);
  const trader = pickTrader(content, previousState?.traderId, busyTraderIds);
  const activeTradeIndices = trader ? pickActiveTradeIndices(trader) : [];
  const rolledEquipment = trader
    ? rollEquipmentForActiveTrades(trader, activeTradeIndices)
    : {};
  // Same trader reassigned (the only-eligible-candidate case) keeps its visit record.
  const visitedTraderId =
    trader?.id === previousState?.traderId
      ? previousState?.visitedTraderId
      : undefined;

  updateGamestate((state) => {
    state.world.caravans[content.id] = {
      traderId: trader?.id,
      visitedTraderId,
      activeTradeIndices,
      rolledEquipment,
      tradeCounts: {},
      generatedAtTick: nowTick,
    };
    return state;
  });
}

export function caravanProcessTick(): void {
  const nowTick = timerTicksElapsed();

  worldNodesOfType('CaravanNode').forEach((entry) => {
    const content = worldNodeCaravan(entry);
    if (!content) return;

    const state = worldCaravansState()[content.id];
    if (!isDueForRegeneration(content, state, nowTick)) return;

    regenerateCaravanNode(content, state, nowTick);
  });
}
