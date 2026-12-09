import {
  elementalBoonFloor,
  elementalResistanceClamp,
} from '@helpers/combat/combat-element';
import { PHYSICAL_RESISTANCE_HERO_MAX } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import { characterNonGearEffects } from '@helpers/hero/hero-effect';
import {
  affixEffectsOfKind,
  equipmentItemAffixEffects,
} from '@helpers/item/affix';
import {
  equipmentDimensionTotals,
  equippedItems,
} from '@helpers/item/equipment';
import {
  affixEffectsAddToBlock,
  ELEMENT_BOON_BONUS,
  ELEMENT_RESISTANCE_BONUS,
} from '@helpers/item/equipment-bonus';
import type {
  Character,
  ElementBlock,
  ElementResistanceBlock,
  EquipmentBlock,
  EquipmentBonusDimension,
  EquipmentContent,
  EquipmentItem,
  GameElement,
  ResistanceElement,
} from '@interfaces';
import { GameElementOrder } from '@interfaces';

function characterElementBlock<K extends ResistanceElement>(
  character: Character,
  dimension: EquipmentBonusDimension<K>,
): Record<K, number> {
  return affixEffectsAddToBlock(
    equipmentDimensionTotals(character.equipment, dimension),
    characterNonGearEffects(character),
    dimension,
  );
}

// Clamped here so the stat panel shows exactly what combat uses.
export function characterElementalResistances(
  character: Character,
): ElementResistanceBlock {
  const clamped = elementalResistanceClamp(
    characterElementBlock(character, ELEMENT_RESISTANCE_BONUS),
  );
  return {
    ...clamped,
    Physical: Math.min(clamped.Physical, PHYSICAL_RESISTANCE_HERO_MAX),
  };
}

export function characterElementalBoons(character: Character): ElementBlock {
  return elementalBoonFloor(
    characterElementBlock(character, ELEMENT_BOON_BONUS),
  );
}

function equipmentItemGearElements(item: EquipmentItem): GameElement[] {
  const content = getEntry<EquipmentContent>(item.equipmentId);
  const converted = affixEffectsOfKind(
    equipmentItemAffixEffects(item),
    'ElementConversion',
  ).map((effect) => effect.element);

  return [...(content?.elements ?? []), ...converted];
}

export function equipmentGearElements(
  equipment: EquipmentBlock,
): GameElement[] {
  const elements = new Set(
    equippedItems(equipment).flatMap(equipmentItemGearElements),
  );
  return GameElementOrder.filter((element) => elements.has(element));
}
