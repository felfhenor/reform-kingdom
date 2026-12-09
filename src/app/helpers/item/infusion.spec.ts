import {
  GOLD_PER_ELEMENT_RESIST_POINT,
  GOLD_PER_SKILL_STAT_BONUS_POINT,
  VALUE_MULTIPLIER_PER_ELEMENT,
  VALUE_MULTIPLIER_PER_MONSTER_TYPE,
  VALUE_MULTIPLIER_PER_STAT,
} from '@helpers/config';
import { ensureAffix } from '@helpers/content/ensure-affix';
import { ensureEquipment, ensureItem } from '@helpers/content/ensure-item';
import {
  defaultAffinities,
  defaultCombatStats,
  defaultMonsterTypeDamageBonus,
  defaultResistances,
  defaultStats,
  defaultTagResistances,
} from '@helpers/defaults';
import { isInfusionMaterial } from '@helpers/item/equipment-bonus';
import {
  canInfuseEquipmentItem,
  equipmentItemInfusionBonus,
  equipmentItemInfusionCombatStatBonus,
  equipmentItemInfusionResistanceBonus,
  equipmentItemSlotCount,
  infusionMaterialCost,
  isInfusionUnlocked,
} from '@helpers/item/infusion';
import { applyMaterialDelta } from '@helpers/item/materials';
import type {
  AffixId,
  EquipmentId,
  EquipmentItem,
  EquipmentItemId,
  ItemContent,
  ItemId,
  MonsterType,
  StatBlock,
  TradeskillId,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';
import { beforeEach, describe, expect, it } from 'vitest';

import { buildEquipmentItem } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

const crystal = ensureItem({
  id: 'crystal' as ItemId,
  name: 'Minor Crystal',
  description: '',
  sprite: '0000',
  rarity: 'Common',
  infusionStats: { ...defaultStats(), Strength: 1 },
});

const goldCoin = ensureItem({
  id: 'gold-coin' as ItemId,
  name: 'Gold Coin',
  description: '',
  sprite: '0001',
  rarity: 'Common',
});

const plainMaterial = ensureItem({
  id: 'plain' as ItemId,
  name: 'Plain Material',
  description: '',
  sprite: '0002',
  rarity: 'Common',
});

// Resistance-only material - no infusionStats at all, only infusionDebuffResistances.
const spiritFlesh = ensureItem({
  id: 'spirit-flesh' as ItemId,
  name: 'Spirit Flesh',
  description: '',
  sprite: '0031',
  rarity: 'Common',
  infusionDebuffResistances: { ...defaultTagResistances(), StatDown: 2 },
});

// Combat-stat-only material - no infusionStats at all, only infusionCombatStats.
const vengeanceShard = ensureItem({
  id: 'vengeance-shard' as ItemId,
  name: 'Vengeance Shard',
  description: '',
  sprite: '0032',
  rarity: 'Common',
  infusionCombatStats: { ...defaultCombatStats(), damageReflectPercent: 3 },
});

// MonsterTypeDamage-only material - no infusionStats at all, only infusionMonsterTypeDamage.
const fangShard = ensureItem({
  id: 'fang-shard' as ItemId,
  name: 'Fang Shard',
  description: '',
  sprite: '0033',
  rarity: 'Common',
  infusionMonsterTypeDamage: { ...defaultMonsterTypeDamageBonus(), Beast: 10 },
});

// GatherYield-only material - no infusionStats at all, only infusionGatherYieldBonuses.
const woodShard = ensureItem({
  id: 'wood-shard' as ItemId,
  name: 'Wood Shard',
  description: '',
  sprite: '0034',
  rarity: 'Common',
  infusionGatherYieldBonuses: [
    { tradeskillId: 'Woodworking' as TradeskillId, value: 1 },
  ],
});

const sword = ensureEquipment({
  id: 'sword' as EquipmentId,
  name: 'Sword',
  description: '',
  sprite: '0000',
  rarity: 'Common',
  levelRequirement: 1,
  baseStats: { ...defaultStats(), Strength: 5 },
  type: 'Sword',
  slots: 2,
  grantedSkillIds: [],
});

const swordItem = buildEquipmentItem(sword.id, {
  id: 'sword-1' as EquipmentItemId,
});

const allContent = [
  crystal,
  goldCoin,
  plainMaterial,
  spiritFlesh,
  vengeanceShard,
  fangShard,
  woodShard,
  sword,
];

// Every non-gold item at `materialQty`, plus `goldQty` gold.
function stock(materialQty: number, goldQty: number): void {
  seedGamestate((state) => {
    allContent
      .filter((entry) => entry.__type === 'item' && entry !== goldCoin)
      .forEach((entry) =>
        applyMaterialDelta(state, entry.id as ItemId, materialQty),
      );
    applyMaterialDelta(state, goldCoin.id, goldQty);
  });
}

describe('Infusion Helper Functions', () => {
  beforeEach(() => {
    seedContent(allContent);
  });

  describe('equipmentItemInfusion*Bonus', () => {
    it('sums each wrapper dimension across every non-null slot', () => {
      expect(
        equipmentItemInfusionBonus([crystal.id, crystal.id]).Strength,
      ).toBe(2);
      expect(
        equipmentItemInfusionResistanceBonus([spiritFlesh.id, spiritFlesh.id])
          .StatDown,
      ).toBe(4);
      expect(
        equipmentItemInfusionCombatStatBonus([
          vengeanceShard.id,
          vengeanceShard.id,
        ]).damageReflectPercent,
      ).toBe(6);
    });
  });

  describe('equipmentItemSlotCount', () => {
    it('adds an InfusionSlot affix bonus on top of the base slot count', () => {
      const slotAffix = ensureAffix({
        id: 'affix-slot' as AffixId,
        rarity: 'Rare',
        family: 'InfusionSlot',
        effects: [{ kind: 'InfusionSlot', value: 1 }],
      });
      seedContent([...allContent, slotAffix]);

      const withAffix: EquipmentItem = {
        ...swordItem,
        affixIds: [slotAffix.id],
      };
      expect(equipmentItemSlotCount(withAffix)).toBe(3);
    });
  });

  describe('isInfusionUnlocked', () => {
    function discover(...ids: ItemId[]) {
      seedGamestate((state) => {
        ids.forEach((id) => (state.discoveredMaterials[id] = { foundAt: 1 }));
      });
    }

    it.each([
      [
        'ignores discovered materials that grant nothing when infused',
        { discovered: [plainMaterial.id, goldCoin.id], expected: false },
      ],
      [
        'unlocks once any infusion material is discovered',
        { discovered: [plainMaterial.id, crystal.id], expected: true },
      ],
    ])('%s', (_title, { discovered, expected }) => {
      discover(...discovered);
      expect(isInfusionUnlocked()).toBe(expected);
    });
  });

  describe('isInfusionMaterial', () => {
    it('is true when any single infusion block or list has a nonzero value', () => {
      expect(isInfusionMaterial(crystal)).toBe(true);
      expect(isInfusionMaterial(spiritFlesh)).toBe(true);
      expect(isInfusionMaterial(vengeanceShard)).toBe(true);
      expect(isInfusionMaterial(fangShard)).toBe(true);
      expect(isInfusionMaterial(woodShard)).toBe(true);
      expect(
        isInfusionMaterial({
          ...plainMaterial,
          infusionElementalResistances: { ...defaultResistances(), Fire: 5 },
        }),
      ).toBe(true);
      expect(
        isInfusionMaterial({
          ...plainMaterial,
          infusionElementalBoons: { ...defaultAffinities(), Air: 5 },
        }),
      ).toBe(true);
      expect(
        isInfusionMaterial({
          ...plainMaterial,
          infusionSkillStatBonuses: [
            { skillFamily: 'Fireball', stat: 'Vitality', value: 0.5 },
          ],
        }),
      ).toBe(true);
    });

    it.each([
      [
        'is false when infusionStats is present but all zero',
        { overrides: { infusionStats: { ...defaultStats() } } },
      ],
      [
        'is false when infusionSkillStatBonuses is present but all zero',
        {
          overrides: {
            infusionSkillStatBonuses: [
              { skillFamily: 'Fireball', stat: 'Vitality' as const, value: 0 },
            ],
          },
        },
      ],
    ])('%s', (_title, { overrides }) => {
      expect(isInfusionMaterial({ ...plainMaterial, ...overrides })).toBe(
        false,
      );
    });
  });

  describe('infusionMaterialCost', () => {
    function costOf(overrides: Partial<ItemContent>): number {
      seedContent([ensureItem({ ...plainMaterial, ...overrides })]);
      return infusionMaterialCost(plainMaterial.id);
    }

    function statCost(stats: Partial<StatBlock>): number {
      return costOf({ infusionStats: { ...defaultStats(), ...stats } });
    }

    // Weighted keys with the lowest and highest multiplier, so a missing weight changes the answer.
    function cheapestAndDearest<K extends string>(
      multipliers: Record<K, number>,
    ): [K, K] {
      const keys = sortBy(
        Object.keys(multipliers) as K[],
        (key) => multipliers[key],
      );
      return [keys[0], keys[keys.length - 1]];
    }

    // Rounding of the total allows each side to be off by up to half a gold.
    const ROUNDING_SLACK = 1;

    it('costs stat points linearly, scaled by VALUE_MULTIPLIER_PER_STAT for the stat', () => {
      const [cheapStat, dearStat] = cheapestAndDearest(
        VALUE_MULTIPLIER_PER_STAT,
      );
      const onePoint = statCost({ [dearStat]: 1 });

      expect(onePoint).toBeGreaterThan(0);
      expect(
        Math.abs(statCost({ [dearStat]: 10 }) - 10 * onePoint),
      ).toBeLessThanOrEqual(10 * ROUNDING_SLACK);
      expect(onePoint).toBeGreaterThan(statCost({ [cheapStat]: 1 }));
    });

    it('weights each stat independently when a material grants more than one', () => {
      const [cheapStat, dearStat] = cheapestAndDearest(
        VALUE_MULTIPLIER_PER_STAT,
      );
      const separate =
        statCost({ [cheapStat]: 1 }) + statCost({ [dearStat]: 2 });

      expect(
        Math.abs(statCost({ [cheapStat]: 1, [dearStat]: 2 }) - separate),
      ).toBeLessThanOrEqual(ROUNDING_SLACK);
    });

    it.each([
      [
        'costs GOLD_PER_SKILL_STAT_BONUS_POINT per 1.0x of scaling, weighted by the boosted stat',
        {
          overrides: {
            infusionSkillStatBonuses: [
              {
                skillFamily: 'Fireball',
                stat: 'Vitality' as const,
                value: 0.5,
              },
            ],
          },
          expected:
            GOLD_PER_SKILL_STAT_BONUS_POINT *
            0.5 *
            VALUE_MULTIPLIER_PER_STAT.Vitality,
        },
      ],
      [
        'costs elemental resistance per point, weighted by element',
        {
          overrides: {
            infusionElementalResistances: { ...defaultResistances(), Fire: 5 },
          },
          expected:
            GOLD_PER_ELEMENT_RESIST_POINT *
            5 *
            VALUE_MULTIPLIER_PER_ELEMENT.Fire,
        },
      ],
    ])('%s', (_title, { overrides, expected }) => {
      seedContent([ensureItem({ ...plainMaterial, ...overrides })]);

      expect(infusionMaterialCost(plainMaterial.id)).toBe(expected);
    });

    it('costs monster-type damage per point, scaled by VALUE_MULTIPLIER_PER_MONSTER_TYPE for the type', () => {
      const [cheapType, dearType] = cheapestAndDearest(
        VALUE_MULTIPLIER_PER_MONSTER_TYPE,
      );
      const damageCost = (damage: Partial<Record<MonsterType, number>>) =>
        costOf({
          infusionMonsterTypeDamage: {
            ...defaultMonsterTypeDamageBonus(),
            ...damage,
          },
        });
      const onePoint = damageCost({ [dearType]: 1 });

      expect(onePoint).toBeGreaterThan(0);
      expect(
        Math.abs(damageCost({ [dearType]: 10 }) - 10 * onePoint),
      ).toBeLessThanOrEqual(10 * ROUNDING_SLACK);
      expect(onePoint).toBeGreaterThan(damageCost({ [cheapType]: 1 }));
    });

    it('costs GatherYield per point of value, unweighted by tradeskill', () => {
      const yieldCost = (tradeskillId: string, value: number) =>
        costOf({
          infusionGatherYieldBonuses: [
            { tradeskillId: tradeskillId as TradeskillId, value },
          ],
        });
      const onePoint = yieldCost('Woodworking', 1);

      expect(onePoint).toBeGreaterThan(0);
      expect(yieldCost('Blacksmithing', 1)).toBe(onePoint);
      expect(
        Math.abs(yieldCost('Woodworking', 10) - 10 * onePoint),
      ).toBeLessThanOrEqual(10 * ROUNDING_SLACK);
    });
  });

  describe('canInfuseEquipmentItem', () => {
    beforeEach(() => {
      stock(1000, 6600);
    });

    it.each([
      [
        'allows infusing an empty slot when material and gold are available',
        { slot: 0, material: crystal.id, expected: true },
      ],
      [
        'rejects a negative slot index',
        { slot: -1, material: crystal.id, expected: false },
      ],
      [
        'rejects a slot index at or beyond the item slot count',
        { slot: 2, material: crystal.id, expected: false },
      ],
      [
        'rejects a material with no infusionStats',
        { slot: 0, material: plainMaterial.id, expected: false },
      ],
    ])('%s', (_title, { slot, material, expected }) => {
      expect(canInfuseEquipmentItem(swordItem, slot, material)).toBe(expected);
    });

    it('allows overwriting an already-infused slot', () => {
      const infused: EquipmentItem = {
        ...swordItem,
        infusedItemIds: [crystal.id, null],
      };
      expect(canInfuseEquipmentItem(infused, 0, crystal.id)).toBe(true);
    });

    it.each([
      [
        'rejects when the player does not own the material',
        { materialQty: 0, goldQty: 6600 },
      ],
      [
        'rejects when the player cannot afford the gold cost',
        { materialQty: 1000, goldQty: 0 },
      ],
    ])('%s', (_title, { materialQty, goldQty }) => {
      stock(materialQty, goldQty);
      expect(canInfuseEquipmentItem(swordItem, 0, crystal.id)).toBe(false);
    });
  });
});
