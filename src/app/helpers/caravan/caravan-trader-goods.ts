import {
  caravanTokenTradesForRun,
  caravanTradesForRun,
} from '@helpers/chaos/chaos-rows';
import { getEntriesByType } from '@helpers/content/content';
import type {
  CaravanContent,
  CaravanTraderContent,
  EquipmentId,
  ItemId,
} from '@interfaces';
import { compact } from 'es-toolkit/compat';

// Ignores which traders are currently rolled.
export function caravanTraderSoldGoodIds(): Set<ItemId | EquipmentId> {
  const trades = getEntriesByType<CaravanTraderContent>(
    'caravantrader',
  ).flatMap((trader) => [
    ...caravanTradesForRun(trader.trades).filter(
      (trade) => trade.type === 'sell',
    ),
    ...caravanTokenTradesForRun(trader.tokenTrades),
  ]);

  return new Set(
    trades.flatMap((trade) => compact([trade.itemId, trade.equipmentId])),
  );
}

// Traders matching content's traderCategories and level range; zero eligible traders leaves the caravan unstaffed (see caravanProcessTick).
export function caravanEligibleTraders(
  content: CaravanContent,
): CaravanTraderContent[] {
  return getEntriesByType<CaravanTraderContent>('caravantrader').filter(
    (trader) =>
      content.traderCategories.includes(trader.category) &&
      trader.level >= content.level.min &&
      trader.level <= content.level.max,
  );
}
