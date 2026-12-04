import { GOLD_COIN_NAME } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import type { ExchangeNodeExchange, ItemContent } from '@interfaces';

export function exchangeIsGoldPriced(exchange: ExchangeNodeExchange): boolean {
  return (
    exchange.kind === 'Item' &&
    exchange.input.itemId === getEntry<ItemContent>(GOLD_COIN_NAME)?.id
  );
}
