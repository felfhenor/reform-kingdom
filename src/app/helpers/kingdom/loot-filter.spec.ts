import { LOOT_FILTER_AUTO_SELL_PERCENT } from '@helpers/config';
import { ensureAffix } from '@helpers/content/ensure-affix';
import { ensureEquipment, ensureItem } from '@helpers/content/ensure-item';
import { defaultLootFilterSettings, defaultStats } from '@helpers/defaults';
import { getGoldQuantity } from '@helpers/item/materials';
import {
  equipmentSellValue,
  isEquipmentDiscovered,
} from '@helpers/kingdom/armory';
import {
  armoryCapForState,
  armoryOverflowCapForState,
} from '@helpers/kingdom/armory-global-effects';
import {
  armoryAddLootDrop,
  equipmentPassesLootFilter,
} from '@helpers/kingdom/loot-filter';
import { armoryState, gamestate } from '@helpers/state-game';
import type {
  AffixId,
  EquipmentId,
  GameState,
  ItemId,
  LootDropOutcome,
  LootFilterSettings,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { buildEquipmentItem } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';

const sword = ensureEquipment({
  id: 'sword' as EquipmentId,
  name: 'Sword',
  type: 'Sword',
  rarity: 'Common',
  levelRequirement: 5,
  baseStats: { ...defaultStats(), Strength: 10 },
});

function filtersWith(
  edit: (filters: LootFilterSettings) => void,
): LootFilterSettings {
  const filters = defaultLootFilterSettings();
  edit(filters);
  return filters;
}

function rejectSwords(state: GameState) {
  state.lootFilters.keepEquipmentTypes.Sword = false;
}

function fillArmory(state: GameState) {
  state.armory = Array.from({ length: armoryOverflowCapForState(state) }, () =>
    buildEquipmentItem(sword.id),
  );
}

function drop(
  edit: (state: GameState) => void = () => undefined,
  equipmentId = sword.id,
): LootDropOutcome {
  seedGamestate(edit);
  return inTick(() => armoryAddLootDrop(equipmentId, 'Combat'));
}

beforeEach(() => {
  seedContent([sword, ensureItem({ id: 'gold' as ItemId, name: 'Gold Coin' })]);
});

describe('equipmentPassesLootFilter', () => {
  it('keeps only drops of a kept rarity and type at or above the minimum level', () => {
    expect(
      equipmentPassesLootFilter(
        sword,
        defaultLootFilterSettings(),
        'Combat',
        [],
      ),
    ).toBe(true);
    expect(
      equipmentPassesLootFilter(
        sword,
        filtersWith((f) => (f.minimumItemLevel = sword.levelRequirement)),
        'Combat',
        [],
      ),
    ).toBe(true);

    [
      filtersWith((f) => (f.keepRarities.Common = false)),
      filtersWith((f) => (f.minimumItemLevel = sword.levelRequirement + 1)),
      filtersWith((f) => (f.keepEquipmentTypes.Sword = false)),
    ].forEach((filters) => {
      expect(equipmentPassesLootFilter(sword, filters, 'Combat', [])).toBe(
        false,
      );
    });
  });

  it('keeps everything from a source that is not set to auto-sell', () => {
    const filters = filtersWith((f) => {
      f.keepEquipmentTypes.Sword = false;
      f.sellFromSources.Crafting = false;
    });

    expect(equipmentPassesLootFilter(sword, filters, 'Crafting', [])).toBe(
      true,
    );
    expect(equipmentPassesLootFilter(sword, filters, 'Combat', [])).toBe(false);
  });

  it('always keeps an excepted item, whatever the other rules say', () => {
    const filters = filtersWith((f) => {
      f.keepRarities.Common = false;
      f.keepEquipmentTypes.Sword = false;
      f.minimumItemLevel = sword.levelRequirement + 1;
      f.exceptEquipment = [sword.id];
    });

    expect(equipmentPassesLootFilter(sword, filters, 'Combat', [])).toBe(true);
    expect(equipmentPassesLootFilter(sword, filters, 'Crafting', [])).toBe(
      true,
    );
  });

  it.each([
    [
      'keeps a drop under the armory limit',
      { max: 3, except: [], held: 'sword', expected: true },
    ],
    [
      'sells a drop at the armory limit',
      { max: 2, except: [], held: 'sword', expected: false },
    ],
    [
      'keeps every copy when no limit is set',
      { max: undefined, except: [], held: 'sword', expected: true },
    ],
    [
      'sells every copy when the limit is 0',
      { max: 0, except: [], held: 'axe', expected: false },
    ],
    [
      'keeps an excepted item past the limit',
      { max: 2, except: ['sword'], held: 'sword', expected: true },
    ],
    [
      'counts only copies of the same item',
      { max: 2, except: [], held: 'axe', expected: true },
    ],
  ])('%s', (_title, { max, except, held, expected }) => {
    const filters = filtersWith((f) => {
      f.maxInArmory = max;
      f.exceptEquipment = except as EquipmentId[];
    });
    const armory = [
      buildEquipmentItem(held as EquipmentId),
      buildEquipmentItem(held as EquipmentId),
    ];

    expect(equipmentPassesLootFilter(sword, filters, 'Combat', armory)).toBe(
      expected,
    );
  });
});

describe('armoryAddLootDrop', () => {
  it('curses combat drops only while cursed drops are on', () => {
    const curse = ensureAffix({
      id: 'curse' as AffixId,
      name: 'Dulling',
      family: 'Curse',
      position: 'Prefix',
    });
    seedContent([sword, curse]);
    const cursedState = (state: GameState) => {
      state.globalEffectSums.cursedDrops = true;
    };

    drop(cursedState);
    expect(armoryState()[0].affixIds).toEqual([curse.id]);

    seedGamestate(cursedState);
    inTick(() => armoryAddLootDrop(sword.id, 'Crafting'));
    expect(armoryState()[0].affixIds).toEqual([]);
  });

  it('rolls extra affixes on combat drops', () => {
    const might = ensureAffix({
      id: 'might' as AffixId,
      name: 'Mighty',
      family: 'Might',
    });
    seedContent([sword, might]);

    drop((state) => {
      state.globalEffectSums.dropExtraAffixes = 1;
    });
    expect(armoryState()[0].affixIds).toEqual([might.id]);
  });

  it('rolls crafted extra affixes only on crafted gear', () => {
    const might = ensureAffix({
      id: 'might' as AffixId,
      name: 'Mighty',
      family: 'Might',
    });
    seedContent([sword, might]);
    const craftedState = (state: GameState) => {
      state.globalEffectSums.craftedExtraAffixes = 1;
    };

    drop(craftedState);
    expect(armoryState()[0].affixIds).toEqual([]);

    seedGamestate(craftedState);
    inTick(() => armoryAddLootDrop(sword.id, 'Crafting'));
    expect(armoryState()[0].affixIds).toEqual([might.id]);
  });

  it('keeps a drop the filter accepts in the armory', () => {
    expect(drop()).toEqual({ kind: 'Kept', content: sword });

    expect(armoryState().map((item) => item.equipmentId)).toEqual([sword.id]);
    expect(isEquipmentDiscovered(sword.id)).toBe(true);
    expect(getGoldQuantity()).toBe(0);
  });

  it('sells a rejected drop on the spot, even with the armory full, still discovering it', () => {
    const goldEarned = Math.round(
      equipmentSellValue({
        item: buildEquipmentItem(sword.id),
        content: sword,
      }) * LOOT_FILTER_AUTO_SELL_PERCENT,
    );

    const outcome = drop((state) => {
      rejectSwords(state);
      fillArmory(state);
    });

    expect(goldEarned).toBeGreaterThan(0);
    expect(outcome).toEqual({ kind: 'AutoSold', content: sword, goldEarned });
    expect(getGoldQuantity()).toBe(goldEarned);
    expect(armoryState()).toHaveLength(armoryOverflowCapForState(gamestate()));
    expect(isEquipmentDiscovered(sword.id)).toBe(true);
  });

  it('sells a drop once the armory holds the limit of that item', () => {
    const atLimit = (state: GameState) => {
      state.lootFilters.maxInArmory = 1;
      state.armory = [buildEquipmentItem(sword.id)];
    };

    expect(drop(atLimit).kind).toBe('AutoSold');
    expect(armoryState()).toHaveLength(1);
  });

  it('lets drops overflow the normal armory cap', () => {
    const atCap = (state: GameState) => {
      state.armory = Array.from({ length: armoryCapForState(state) }, () =>
        buildEquipmentItem(sword.id),
      );
    };

    expect(armoryCapForState(gamestate())).toBeLessThan(
      armoryOverflowCapForState(gamestate()),
    );
    expect(drop(atCap).kind).toBe('Kept');
    expect(drop(atCap, 'gone' as EquipmentId).kind).toBe('UnknownContent');
  });

  it('loses a kept drop once the armory is past its loot overflow', () => {
    expect(drop(fillArmory)).toEqual({ kind: 'NoRoom' });

    expect(armoryState()).toHaveLength(armoryOverflowCapForState(gamestate()));
  });

  it('still stores a drop whose content is gone, unfiltered', () => {
    const gone = 'gone' as EquipmentId;

    expect(drop(rejectSwords, gone)).toEqual({ kind: 'UnknownContent' });
    expect(armoryState().map((item) => item.equipmentId)).toEqual([gone]);

    expect(drop(fillArmory, gone)).toEqual({ kind: 'NoRoom' });
  });
});
