import { ensureTown } from '@helpers/content/ensure-town';
import { worldTownsState } from '@helpers/state-game';
import { townShopProcessTick } from '@helpers/town/shop/town-shop-tick';
import type { EquipmentId, TownId } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { buildTownNodeState, buildTownStockEntry } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';

const now = 500;
function town(itemExpirationTimer: number) {
  return ensureTown({
    id: 'larsia' as TownId,
    name: 'Larsia',
    traders: { itemExpirationTimer },
  });
}

// One entry per age, named by how many ticks old it is.
function seedStock(expirationTimer: number, ages: number[]): void {
  const content = town(expirationTimer);
  seedContent([content]);
  seedGamestate((state) => {
    state.clock.numTicks = now;
    state.world.towns[content.id] = buildTownNodeState({
      stock: ages.map((age) =>
        buildTownStockEntry(`aged-${age}` as EquipmentId, now - age),
      ),
    });
  });
}

function stockAges() {
  return worldTownsState()['larsia' as TownId].stock.map((entry) =>
    Number(entry.equipmentItem.equipmentId.replace('aged-', '')),
  );
}

describe('townShopProcessTick', () => {
  it.each([
    [
      'expires stock once it reaches the towns expiration age',
      { timer: 100, ages: [50, 99, 100, 200], kept: [50, 99] },
    ],
    [
      'keeps stock forever in a town with expiration turned off',
      { timer: 0, ages: [50, 10_000], kept: [50, 10_000] },
    ],
  ])('%s', (_title, { timer, ages, kept }) => {
    seedStock(timer, ages);

    inTick(() => townShopProcessTick());

    expect(stockAges()).toEqual(kept);
  });
});
