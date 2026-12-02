import { ensureEquipment } from '@helpers/content/ensure-item';
import { ensureTown } from '@helpers/content/ensure-town';
import { defaultStats } from '@helpers/defaults';
import { equipmentSellValue } from '@helpers/kingdom/armory';
import { townShopPrice, townStockPrice } from '@helpers/town/shop/town-price';
import type { EquipmentId, TownId } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { buildTownStockEntry } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

const sword = ensureEquipment({
  id: 'sword' as EquipmentId,
  name: 'Sword',
  baseStats: { ...defaultStats(), Strength: 40 },
});
function townWithMarkup(sell: number) {
  return ensureTown({
    id: 'larsia' as TownId,
    traders: { markupPercentages: { sell, buy: 0 } },
  });
}

describe('townStockPrice', () => {
  it('marks up the items sell value by the towns sell markup, never below 1 gold', () => {
    seedContent([sword]);
    const entry = buildTownStockEntry(sword.id);
    const value = equipmentSellValue({
      item: entry.equipmentItem,
      content: sword,
    });

    expect(townStockPrice(townWithMarkup(25), entry)).toBe(
      Math.round(value * 1.25),
    );
    expect(townStockPrice(townWithMarkup(-100), entry)).toBe(1);
  });

  it('has no price for stock whose content is gone', () => {
    seedContent([]);

    expect(
      townStockPrice(townWithMarkup(0), buildTownStockEntry(sword.id)),
    ).toBeUndefined();
  });
});

describe('townShopPrice', () => {
  it('applies the shop price effect on top of the town markup', () => {
    seedGamestate((state) => {
      state.globalEffectSums.shopPriceMultiplierBonus = -0.25;
    });

    expect(townShopPrice(townWithMarkup(20), 100)).toBe(90);
  });

  it('never drops below 1 gold, even at a full discount', () => {
    seedGamestate((state) => {
      state.globalEffectSums.shopPriceMultiplierBonus = -1;
    });

    expect(townShopPrice(townWithMarkup(0), 100)).toBe(1);
  });
});
