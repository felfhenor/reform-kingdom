import { ensureGlobalEffectEffect } from '@helpers/content/ensure-globaleffect';
import { VALID_GAME_ELEMENTS } from '@helpers/content/ensure-helpers-constants';
import {
  ensureArray,
  ensureEnumArray,
} from '@helpers/content/ensure-helpers-core';
import {
  ensureCombatStats,
  ensureElementBlock,
  ensureMonsterTypeDamage,
  ensureResistanceBlock,
  ensureSkillStatBonus,
  ensureStats,
  ensureTagResistances,
} from '@helpers/content/ensure-helpers-stats';
import type {
  CollectibleContent,
  CollectibleId,
  EquipmentContent,
  EquipmentId,
  GatherYieldBonus,
  ItemContent,
  ItemId,
  TradeskillId,
} from '@interfaces';

function ensureGatherYieldBonus(
  bonus: Record<string, unknown> = {},
): GatherYieldBonus {
  return {
    tradeskillId:
      (bonus['tradeskillId'] as TradeskillId) ?? ('UNKNOWN' as TradeskillId),
    value: (bonus['value'] as number) ?? 0,
  };
}

export function ensureCollectible(
  collectible: Partial<CollectibleContent>,
): Required<CollectibleContent> {
  return {
    id: collectible.id ?? ('UNKNOWN' as CollectibleId),
    name: collectible.name ?? 'UNKNOWN',
    __type: 'collectible',
    postFel: collectible.postFel ?? false,
    description: collectible.description ?? 'UNKNOWN',
    sprite: collectible.sprite ?? 'UNKNOWN',
    rarity: collectible.rarity ?? 'Common',
    unobtainable: collectible.unobtainable ?? false,
    effects: ensureArray(collectible.effects, ensureGlobalEffectEffect),
  };
}

export function ensureEquipment(
  equipment: Partial<EquipmentContent>,
): Required<EquipmentContent> {
  return {
    id: equipment.id ?? ('UNKNOWN' as EquipmentId),
    name: equipment.name ?? 'UNKNOWN',
    __type: 'equipment',
    postFel: equipment.postFel ?? false,
    levelRequirement: equipment.levelRequirement ?? 1,
    rarity: equipment.rarity ?? 'Common',
    description: equipment.description ?? 'UNKNOWN',
    baseStats: ensureStats(equipment.baseStats),
    debuffResistances: ensureTagResistances(equipment.debuffResistances),
    combatStats: ensureCombatStats(equipment.combatStats),
    monsterTypeDamage: ensureMonsterTypeDamage(equipment.monsterTypeDamage),
    elementalResistances: ensureResistanceBlock(equipment.elementalResistances),
    elementalBoons: ensureElementBlock(equipment.elementalBoons),
    elements: ensureEnumArray(equipment.elements, VALID_GAME_ELEMENTS),
    gatherYieldBonuses: ensureArray(
      equipment.gatherYieldBonuses,
      ensureGatherYieldBonus,
    ),
    skillStatBonuses: ensureArray(
      equipment.skillStatBonuses,
      ensureSkillStatBonus,
    ),
    sprite: equipment.sprite ?? 'UNKNOWN',
    type: equipment.type ?? 'Accessory',
    // Defaults to 0, not 1 - infusion slots must always be explicitly
    // opted into at the data level. This fallback only guards against
    // malformed/legacy entries, it does not grant free slots.
    slots: equipment.slots ?? 0,
    grantedSkillIds: equipment.grantedSkillIds ?? [],
    fixedAffixIds: equipment.fixedAffixIds ?? [],
    unobtainable: equipment.unobtainable ?? false,
  };
}

export function ensureItem(item: Partial<ItemContent>): Required<ItemContent> {
  return {
    id: item.id ?? ('UNKNOWN' as ItemId),
    name: item.name ?? 'UNKNOWN',
    __type: 'item',
    postFel: item.postFel ?? false,
    rarity: item.rarity ?? 'Common',
    description: item.description ?? 'UNKNOWN',
    sprite: item.sprite ?? 'UNKNOWN',
    infusionStats: ensureStats(item.infusionStats),
    infusionDebuffResistances: ensureTagResistances(
      item.infusionDebuffResistances,
    ),
    infusionCombatStats: ensureCombatStats(item.infusionCombatStats),
    infusionMonsterTypeDamage: ensureMonsterTypeDamage(
      item.infusionMonsterTypeDamage,
    ),
    infusionElementalResistances: ensureResistanceBlock(
      item.infusionElementalResistances,
    ),
    infusionElementalBoons: ensureElementBlock(item.infusionElementalBoons),
    infusionGatherYieldBonuses: ensureArray(
      item.infusionGatherYieldBonuses,
      ensureGatherYieldBonus,
    ),
    infusionSkillStatBonuses: ensureArray(
      item.infusionSkillStatBonuses,
      ensureSkillStatBonus,
    ),
    unobtainable: item.unobtainable ?? false,
    keyItem: item.keyItem ?? false,
  };
}
