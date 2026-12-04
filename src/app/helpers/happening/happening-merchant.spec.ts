import { ensureExchangeNode } from '@helpers/content/ensure-exchangenode';
import { ensureHappening } from '@helpers/content/ensure-happening';
import { ensureItem } from '@helpers/content/ensure-item';
import {
  applyItemExchange,
  exchangeCanAfford,
  exchangeIsListed,
} from '@helpers/exchange/exchange';
import { happeningConditionMet } from '@helpers/happening/happening-condition';
import {
  gamestate,
  happeningsState,
  updateGamestate,
} from '@helpers/state-game';
import { worldNodeInteractionKind } from '@helpers/world-node/world-node-status';
import { worldNodeExchange } from '@helpers/world-node/world-nodes';
import type {
  ExchangeNodeId,
  ExchangeResult,
  HappeningId,
  ItemId,
  WorldNodeEntry,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const gold = ensureItem({ id: 'gold' as ItemId, name: 'Gold Coin' });
const sunKey = ensureItem({
  id: 'key' as ItemId,
  name: 'Sun Key',
  keyItem: true,
});
const stall = ensureExchangeNode({
  id: 'stall' as ExchangeNodeId,
  name: 'Key Stall',
  exchanges: [
    {
      kind: 'Item',
      input: { itemId: gold.id, required: 50 },
      output: { itemId: sunKey.id, quantity: 1 },
      costs: [],
    },
  ],
});
const merchant = ensureHappening({
  id: 'merchant' as HappeningId,
  name: 'Key Merchant',
  kind: 'Exchange',
  exchangeNodeId: stall.id,
});

let slot: WorldNodeEntry;

beforeEach(() => {
  seedContent([gold, sunKey, stall, merchant]);
  slot = seedWorldNodes([{ name: 'Slot', type: 'RandomEvent', x: 2 }])['Slot'];
  seedGamestate((state) => {
    state.happenings.active[slot.nodeName] = {
      happeningId: merchant.id,
      spawnedAtTick: 0,
    };
  });
});

describe('merchant happenings', () => {
  it('act as their exchangenode while on the map', () => {
    expect(worldNodeExchange(slot)?.id).toBe(stall.id);
    expect(worldNodeInteractionKind(slot)).toBe('Exchange');
  });

  it('leave after one trade, so a repeat in the same write fails', () => {
    seedGamestate((state) => {
      state.happenings.active[slot.nodeName] = {
        happeningId: merchant.id,
        spawnedAtTick: 0,
      };
      state.materials[gold.id] = { quantity: 200, foundAt: 1 };
    });
    const results: ExchangeResult[] = [];
    inTick(() =>
      updateGamestate((state) => {
        results.push(applyItemExchange(state, slot.nodeName, 0));
        results.push(applyItemExchange(state, slot.nodeName, 0));
        return state;
      }),
    );

    expect(results).toEqual(['ok', 'invalid']);
    expect(gamestate().materials[sunKey.id]?.quantity).toBe(1);
    expect(happeningsState().active).toEqual({});
    expect(happeningsState().resolved[merchant.id]).toBeDefined();
  });

  it('show gold-priced trades the party cannot afford yet', () => {
    const exchange = stall.exchanges[0];

    expect(exchangeIsListed(gamestate(), stall, exchange)).toBe(true);
    expect(exchangeCanAfford(gamestate(), exchange)).toBe(false);
  });

  it('check key items with OwnItem', () => {
    const condition = {
      kind: 'OwnItem' as const,
      itemId: sunKey.id,
      quantity: 1,
    };
    expect(happeningConditionMet(gamestate(), condition)).toBe(false);

    const state = seedGamestate(
      (s) => (s.materials[sunKey.id] = { quantity: 1, foundAt: 1 }),
    );
    expect(happeningConditionMet(state, condition)).toBe(true);
  });
});
