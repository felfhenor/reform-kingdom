import {
  equipmentSlotGroups,
  equipmentSlotLayouts,
  equipmentSlotsKey,
} from '@helpers/item/equipment-slot-groups';
import type { EquipmentItemType, EquipmentSlot } from '@interfaces';
import { EquipmentTypeToSlot } from '@interfaces';
import { afterEach, describe, expect, it } from 'vitest';

const slotTable = EquipmentTypeToSlot as Record<string, EquipmentSlot[]>;
const extraTypes: EquipmentItemType[] = [];

function addType(name: string, slots: EquipmentSlot[]): void {
  slotTable[name] = slots;
  extraTypes.push(name as EquipmentItemType);
}

afterEach(() => {
  extraTypes.splice(0).forEach((type) => delete slotTable[type]);
});

describe('equipmentSlotsKey', () => {
  it('ignores slot order', () => {
    expect(equipmentSlotsKey(['Offhand', 'Weapon'])).toBe(
      equipmentSlotsKey(['Weapon', 'Offhand']),
    );
  });
});

describe('equipmentSlotGroups', () => {
  it('groups only Weapon and Offhand with the current item types', () => {
    expect(equipmentSlotGroups()).toEqual([
      ['Armor'],
      ['Helmet'],
      ['Weapon', 'Offhand'],
      ['Ring'],
      ['Accessory'],
      ['Artifact'],
      ['Ammo'],
    ]);
  });

  it('merges groups chained through overlapping types', () => {
    addType('Robe', ['Armor', 'Helmet']);
    addType('Mantle', ['Helmet', 'Accessory']);

    expect(equipmentSlotGroups()).toContainEqual([
      'Armor',
      'Helmet',
      'Accessory',
    ]);
    expect(equipmentSlotGroups()).not.toContainEqual(['Armor']);
  });
});

describe('equipmentSlotLayouts', () => {
  it.each<
    [
      string,
      {
        slots: EquipmentSlot[];
        patterns: EquipmentSlot[][];
        expected: EquipmentSlot[][][];
      },
    ]
  >([
    [
      'lists every non-overlapping cover of the slots, including leaving them as-is',
      {
        slots: ['Weapon', 'Offhand'],
        patterns: [['Weapon', 'Offhand'], ['Weapon'], ['Offhand']],
        expected: [
          [],
          [['Offhand']],
          [['Weapon', 'Offhand']],
          [['Weapon']],
          [['Weapon'], ['Offhand']],
        ],
      },
    ],
    [
      'skips patterns that reach outside the given slots',
      {
        slots: ['Armor'],
        patterns: [['Armor', 'Helmet'], ['Armor']],
        expected: [[], [['Armor']]],
      },
    ],
  ])('%s', (_title, { slots, patterns, expected }) => {
    expect(equipmentSlotLayouts(slots, patterns)).toEqual(expected);
  });
});
