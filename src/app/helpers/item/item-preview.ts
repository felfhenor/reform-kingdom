import { getEntry } from '@helpers/content/content';
import {
  recipeBackdropSprite,
  recipeResultContent,
  recipeResultSpritesheet,
  recipeStylizedName,
} from '@helpers/crafting/recipes';
import { getUnlockedJobs } from '@helpers/hero/job';
import { skillFamilyEntry, skillFamilyText } from '@helpers/hero/skill';
import {
  contentDescription,
  contentName,
  contentShorthand,
} from '@helpers/i18n/i18n-content';
import {
  equipmentFixedAffixItem,
  equipmentItemCurseDescriptions,
  equipmentItemDisplayName,
  equipmentItemMiscAffixDescriptions,
} from '@helpers/item/affix';
import {
  equipmentItemGatherYieldBonuses,
  equipmentItemSkillStatBonuses,
} from '@helpers/item/equipment-bonus';
import {
  equipmentItemBonusCombatStats,
  equipmentItemBonusElementalBoons,
  equipmentItemBonusElementalResistances,
  equipmentItemBonusMonsterTypeDamage,
  equipmentItemBonusResistances,
  equipmentItemBonusStats,
} from '@helpers/item/equipment-display';
import { equipmentItemGrantedSkills } from '@helpers/item/equipment-display.ui';
import { rumorSprite, rumorTeaser } from '@helpers/rumor/rumor';
import {
  type CollectibleContent,
  type CollectibleId,
  type EquipmentContent,
  type EquipmentId,
  type EquipmentItem,
  type GatherYieldBonus,
  type ItemContent,
  type ItemId,
  type ItemPreviewContent,
  type ItemPreviewDisplay,
  type ItemPreviewSpritesheet,
  type RecipeContent,
  type RecipeId,
  type RumorContent,
  type RumorId,
  type SkillStatBonus,
  type SkillStatBonusDisplay,
  type TradeskillContent,
  type WorkerContent,
  type WorkerId,
} from '@interfaces';

// Shorthands of every job that can equip this type, shown in item tooltips.
function equippableJobNames(equipment: EquipmentContent): string[] {
  return getUnlockedJobs()
    .filter((j) => j.equippableTypes.includes(equipment.type))
    .map(contentShorthand);
}

// Resolves each tradeskillId to its display name/icon - shared by the equipment tooltip and the infusion screen (a raw, uncombined material's own infusionGatherYieldBonuses).
export function resolveGatherYieldBonusDisplay(
  bonuses: GatherYieldBonus[],
): NonNullable<ItemPreviewDisplay['gatherYieldBonuses']> {
  return bonuses.map((bonus) => {
    const tradeskill = getEntry<TradeskillContent>(bonus.tradeskillId);
    return {
      tradeskillName: tradeskill ? contentName(tradeskill) : bonus.tradeskillId,
      tradeskillSprite: tradeskill?.sprite ?? '',
      value: bonus.value,
    };
  });
}

// undefined (not []) when there's nothing to show, matching how resistances/combatStats stay undefined for gear with no bonus in that dimension.
function gatherYieldBonusDisplay(
  content: EquipmentContent,
  instance?: EquipmentItem,
): ItemPreviewDisplay['gatherYieldBonuses'] {
  const bonuses = resolveGatherYieldBonusDisplay(
    equipmentItemGatherYieldBonuses(content, instance),
  );

  return bonuses.length > 0 ? bonuses : undefined;
}

export function resolveSkillStatBonusDisplay(
  bonuses: SkillStatBonus[],
): SkillStatBonusDisplay[] {
  return bonuses.map((bonus) => ({
    skillName: skillFamilyText(bonus.skillFamily),
    skillSprite: skillFamilyEntry(bonus.skillFamily)?.sprite ?? '',
    stat: bonus.stat,
    value: bonus.value,
  }));
}

function skillStatBonusDisplay(
  content: EquipmentContent,
  instance?: EquipmentItem,
): ItemPreviewDisplay['skillStatBonuses'] {
  const bonuses = resolveSkillStatBonusDisplay(
    equipmentItemSkillStatBonuses(content, instance),
  );

  return bonuses.length > 0 ? bonuses : undefined;
}

export function itemPreviewDisplay(
  spritesheet: ItemPreviewSpritesheet,
  content: ItemPreviewContent,
  ownedInstance?: EquipmentItem,
): ItemPreviewDisplay {
  const instance =
    ownedInstance ??
    ('fixedAffixIds' in content ? equipmentFixedAffixItem(content) : undefined);
  const base: Partial<ItemPreviewDisplay> = {
    name: contentName(content),
    description: contentDescription(content),
    sprite: content.sprite,
    spritesheet,
    rarity: content.rarity,
    skills: [],
  };

  if (instance) {
    base.name = equipmentItemDisplayName(instance, contentName(content));
    base.skills = equipmentItemGrantedSkills(
      instance,
      content as EquipmentContent,
    );
  }

  if (spritesheet === 'worker') {
    return base as ItemPreviewDisplay;
  }

  if ('baseStats' in content) {
    const eqContent = content as EquipmentContent;
    return {
      ...base,
      type: eqContent.type,
      stats: eqContent.baseStats,
      resistances: eqContent.debuffResistances,
      combatStats: eqContent.combatStats,
      monsterTypeDamage: eqContent.monsterTypeDamage,
      elementalResistances: eqContent.elementalResistances,
      elementalBoons: eqContent.elementalBoons,
      elements: eqContent.elements,
      gatherYieldBonuses: gatherYieldBonusDisplay(eqContent, instance),
      skillStatBonuses: skillStatBonusDisplay(eqContent, instance),
      levelRequirement: eqContent.levelRequirement,
      equippableHeroNames: equippableJobNames(eqContent),
      ...(instance
        ? {
            bonusStats: equipmentItemBonusStats(instance),
            bonusResistances: equipmentItemBonusResistances(instance),
            bonusCombatStats: equipmentItemBonusCombatStats(instance),
            bonusMonsterTypeDamage:
              equipmentItemBonusMonsterTypeDamage(instance),
            bonusElementalResistances:
              equipmentItemBonusElementalResistances(instance),
            bonusElementalBoons: equipmentItemBonusElementalBoons(instance),
            miscAffixDescriptions: equipmentItemMiscAffixDescriptions(instance),
            curseDescriptions: equipmentItemCurseDescriptions(instance),
          }
        : {}),
    } as ItemPreviewDisplay;
  }

  if ('infusionStats' in content) {
    const infusionGatherYieldBonuses = resolveGatherYieldBonusDisplay(
      content.infusionGatherYieldBonuses ?? [],
    );

    const infusionSkillStatBonuses = resolveSkillStatBonusDisplay(
      content.infusionSkillStatBonuses ?? [],
    );

    return {
      ...base,
      stats: content.infusionStats,
      resistances: content.infusionDebuffResistances,
      combatStats: content.infusionCombatStats,
      monsterTypeDamage: content.infusionMonsterTypeDamage,
      elementalResistances: content.infusionElementalResistances,
      elementalBoons: content.infusionElementalBoons,
      gatherYieldBonuses:
        infusionGatherYieldBonuses.length > 0
          ? infusionGatherYieldBonuses
          : undefined,
      skillStatBonuses:
        infusionSkillStatBonuses.length > 0
          ? infusionSkillStatBonuses
          : undefined,
    } as ItemPreviewDisplay;
  }

  if (spritesheet === 'collectible') {
    const collectibleContent = content as CollectibleContent;
    return {
      ...base,
      collectibleEffects:
        collectibleContent.effects.length > 0
          ? collectibleContent.effects
          : undefined,
    } as ItemPreviewDisplay;
  }

  return base as ItemPreviewDisplay;
}

// Shared by anything offering a reward/stock pick from this same itemId/equipmentId/collectibleId/recipeId union.
export function resolveRewardDisplay(reward: {
  itemId?: ItemId;
  equipmentId?: EquipmentId;
  workerId?: WorkerId;
  equipmentItem?: EquipmentItem;
  collectibleId?: CollectibleId;
  recipeId?: RecipeId;
  rumorId?: RumorId;
}): ItemPreviewDisplay | undefined {
  if (reward.itemId) {
    const item = getEntry<ItemContent>(reward.itemId);
    return item ? itemPreviewDisplay('item', item) : undefined;
  }

  if (reward.equipmentId) {
    const equipment = getEntry<EquipmentContent>(reward.equipmentId);
    return equipment
      ? itemPreviewDisplay('equipment', equipment, reward.equipmentItem)
      : undefined;
  }

  if (reward.collectibleId) {
    const collectible = getEntry<CollectibleContent>(reward.collectibleId);
    return collectible
      ? itemPreviewDisplay('collectible', collectible)
      : undefined;
  }

  if (reward.recipeId) {
    const recipe = getEntry<RecipeContent>(reward.recipeId);
    const result = recipe ? recipeResultContent(recipe) : undefined;
    if (!recipe || !result) return undefined;

    // Recipe's own name, not the crafted item's - it grants the blueprint.
    return {
      ...itemPreviewDisplay(recipeResultSpritesheet(recipe), result),
      name: recipeStylizedName(recipe),
      backdropSprite: recipeBackdropSprite(),
    };
  }

  if (reward.rumorId) {
    const rumor = getEntry<RumorContent>(reward.rumorId);
    return rumor
      ? {
          name: contentName(rumor),
          description: rumorTeaser(rumor),
          sprite: rumorSprite() ?? '',
          spritesheet: 'item',
          rarity: rumor.rarity,
        }
      : undefined;
  }

  if (reward.workerId) {
    const worker = getEntry<WorkerContent>(reward.workerId);
    return worker ? itemPreviewDisplay('worker', worker) : undefined;
  }

  return undefined;
}
