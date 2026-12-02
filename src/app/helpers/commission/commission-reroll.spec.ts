import {
  applyCommissionReroll,
  commissionCanReroll,
  commissionRerollCost,
} from '@helpers/commission/commission-reroll';
import { mostRecentCommissionResetAt } from '@helpers/commission/commission-reset';
import { ensureCaravan } from '@helpers/content/ensure-caravan';
import { ensureCommissionOffer } from '@helpers/content/ensure-commission';
import { ensureItem } from '@helpers/content/ensure-item';
import { applyMaterialDelta } from '@helpers/item/materials';
import {
  gamestate,
  updateGamestate,
  worldCommissionsState,
} from '@helpers/state-game';
import type {
  CaravanContent,
  CaravanId,
  CommissionNodeState,
  CommissionOfferId,
  ItemId,
} from '@interfaces';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { buildCommissionNodeState } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

const now = Date.UTC(2026, 9, 2, 18);
const resetAt = mostRecentCommissionResetAt(now);

const goldCoin = ensureItem({ id: 'gold-coin' as ItemId, name: 'Gold Coin' });
const offerA = ensureCommissionOffer({
  id: 'offer-a' as CommissionOfferId,
  name: 'Bundle of Wergen Sticks',
});
const offerB = ensureCommissionOffer({
  id: 'offer-b' as CommissionOfferId,
  name: 'Crate of Copper Ore',
});

const caravan: CaravanContent = ensureCaravan({
  id: 'carrina-goblin' as CaravanId,
  commissionOffers: [offerA, offerB].map((o) => ({
    commissionOfferId: o.id,
    weight: 1,
  })),
  commissionReroll: { goldCost: 100, costMultiplier: 3 },
});

function seed(gold: number, node: Partial<CommissionNodeState>): void {
  seedContent([goldCoin, caravan, offerA, offerB]);
  seedGamestate((state) => {
    applyMaterialDelta(state, goldCoin.id, gold);
    state.world.commissions[caravan.id] = buildCommissionNodeState(node);
  });
}

async function reroll(): Promise<boolean> {
  let rerolled = false;
  await updateGamestate((state) => {
    rerolled = applyCommissionReroll(state, caravan, now);
    return state;
  });
  return rerolled;
}

function goldLeft() {
  return gamestate().materials[goldCoin.id]?.quantity ?? 0;
}
function commission() {
  return worldCommissionsState()[caravan.id];
}

beforeEach(() => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  onTestFinished(() => clock.mockRestore());
});

describe('commissionRerollCost', () => {
  it('scales by the multiplier per reroll, ignoring counts from before the daily reset', () => {
    const node = (rerollResetAt: number) =>
      buildCommissionNodeState({ rerollCount: 2, rerollResetAt });

    expect(commissionRerollCost(caravan, undefined, now)).toBe(100);
    expect(commissionRerollCost(caravan, node(resetAt), now)).toBe(900);
    expect(commissionRerollCost(caravan, node(resetAt - 1), now)).toBe(100);
  });
});

describe('commissionCanReroll', () => {
  const node = buildCommissionNodeState({ commissionOfferId: offerA.id });

  beforeEach(() => seed(0, {}));

  it('needs an offer pool and a rolled commission', () => {
    expect(commissionCanReroll(caravan, node)).toBe(true);
    expect(commissionCanReroll(caravan, undefined)).toBe(false);
    expect(
      commissionCanReroll(ensureCaravan({ commissionOffers: [] }), node),
    ).toBe(false);
  });

  it('locks an unfulfilled starting commission', () => {
    const starting = { ...node, isStartingCommission: true };
    expect(commissionCanReroll(caravan, starting)).toBe(false);
    expect(commissionCanReroll(caravan, { ...starting, completed: true })).toBe(
      true,
    );
  });
});

describe('applyCommissionReroll', () => {
  it('spends gold, rolls a different offer, and bumps the daily count', async () => {
    seed(1000, { commissionOfferId: offerA.id, completed: true });

    expect(await reroll()).toBe(true);
    expect(goldLeft()).toBe(900);
    expect(commission()).toMatchObject({
      commissionOfferId: offerB.id,
      completed: false,
      rerollCount: 1,
      rerollResetAt: resetAt,
    });

    expect(await reroll()).toBe(true);
    expect(goldLeft()).toBe(600);
    expect(commission()?.rerollCount).toBe(2);
  });

  it('does nothing without enough gold', async () => {
    seed(99, { commissionOfferId: offerA.id });

    expect(await reroll()).toBe(false);
    expect(goldLeft()).toBe(99);
    expect(commission()?.commissionOfferId).toBe(offerA.id);
  });

  it('resets a count from before the daily reset instead of compounding it', async () => {
    seed(1000, {
      commissionOfferId: offerA.id,
      rerollCount: 2,
      rerollResetAt: resetAt - 1,
    });

    expect(await reroll()).toBe(true);
    expect(goldLeft()).toBe(900);
    expect(commission()?.rerollCount).toBe(1);
  });

  it('leaves an unfulfilled starting commission and the gold alone', async () => {
    const starting = {
      commissionOfferId: offerA.id,
      isStartingCommission: true,
    };
    seed(1000, starting);

    expect(await reroll()).toBe(false);
    expect(goldLeft()).toBe(1000);
    expect(commission()).toMatchObject(starting);
  });

  it('rerolls into the same offer when it is the only one', async () => {
    const solo = ensureCaravan({
      ...caravan,
      commissionOffers: [{ commissionOfferId: offerA.id, weight: 1 }],
    });
    seed(1000, { commissionOfferId: offerA.id, completed: true });
    seedContent([goldCoin, solo, offerA]);

    let rerolled = false;
    await updateGamestate((state) => {
      rerolled = applyCommissionReroll(state, solo, now);
      return state;
    });

    expect(rerolled).toBe(true);
    expect(commission()).toMatchObject({
      commissionOfferId: offerA.id,
      completed: false,
    });
  });
});
