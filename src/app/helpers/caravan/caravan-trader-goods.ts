import {
  caravanTokenTradesForRun,
  caravanTradesForRun,
} from '@helpers/chaos/chaos-rows';
import { getEntriesByType } from '@helpers/content/content';
import type { CaravanTraderContent, EquipmentId, ItemId } from '@interfaces';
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
