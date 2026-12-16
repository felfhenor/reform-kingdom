import {
  defaultAffinities,
  defaultCombatStats,
  defaultEquipment,
  defaultResistances,
  defaultStats,
  defaultTagResistances,
} from '@helpers/defaults';
import type {
  AffixPosition,
  CaravanTradeType,
  CombatStatBlock,
  CurseKind,
  EquipmentItemType,
  EquipmentSkillAttribute,
  EquipmentSkillTargetBehavior,
  EquipmentSkillTargetType,
  EquipmentSlot,
  GameElement,
  GameStat,
  JobAbilityType,
  MonsterType,
  NpcPortraitFaction,
  ResistanceElement,
  SkillTreeRow,
  StatusEffectTag,
} from '@interfaces';
import { EquipmentTypeToSlot } from '@interfaces';

export const VALID_GAME_ELEMENTS = Object.keys(
  defaultAffinities(),
) as GameElement[];
export const VALID_RESISTANCE_ELEMENTS = Object.keys(
  defaultResistances(),
) as ResistanceElement[];
export const VALID_STATUS_EFFECT_TAGS = Object.keys(
  defaultTagResistances(),
) as StatusEffectTag[];
export const VALID_CURSE_KINDS: CurseKind[] = [
  'Bulwark',
  'Backlash',
  'Forgetful',
  'Burdened',
  'Haunted',
];
export const VALID_GAME_STATS = Object.keys(defaultStats()) as GameStat[];
export const VALID_COMBAT_STATS = Object.keys(
  defaultCombatStats(),
) as (keyof CombatStatBlock)[];
export const VALID_EQUIPMENT_SLOTS = Object.keys(
  defaultEquipment(),
) as EquipmentSlot[];
export const VALID_EQUIPMENT_ITEM_TYPES = Object.keys(
  EquipmentTypeToSlot,
) as EquipmentItemType[];
export const VALID_SKILL_TARGET_TYPES: EquipmentSkillTargetType[] = [
  'Allies',
  'Enemies',
  'Self',
  'All',
];
export const VALID_SKILL_TARGET_BEHAVIORS: EquipmentSkillTargetBehavior[] = [
  'Always',
  'ZeroHealth',
  'NotZeroHealth',
  'NotMaxHealth',
  'ZeroEnergy',
  'NotZeroEnergy',
  'NotMaxEnergy',
  'IfStatusEffect',
  'IfNotStatusEffect',
  'IfNoSideStatusEffect',
  'IfNoSummon',
  'IfNoShield',
  'PreferHeroes',
];
export const VALID_AFFIX_POSITIONS: AffixPosition[] = ['Prefix', 'Suffix'];
export const VALID_SKILL_ATTRIBUTES: EquipmentSkillAttribute[] = [
  'BypassDefense',
  'NeverMisses',
  'DamagesTarget',
  'AllowPlink',
  'AllowLuckDodge',
  'CanBeReflected',
  'HealsTarget',
  'RestoresTargetEnergy',
  'DrainsTargetEnergy',
  'ShieldsTarget',
  'Buff',
  'Debuff',
  'Analyzes',
];

export const VALID_MONSTER_TYPES: MonsterType[] = [
  'Amalgamation',
  'Beast',
  'Demon',
  'Humanoid',
  'Insect',
  'Spirit',
  'Forgetter',
  'Devourer',
];

export const VALID_JOB_ABILITY_TYPES: JobAbilityType[] = [
  'RestoreHealthOOC',
  'RestoreEnergyOOC',
  'ShrineDurationBoost',
  'CommissionReputationBoost',
  'AstralDurationBoost',
  'EncounterResetReduction',
  'OnPathTravelSpeed',
  'Intimidation',
  'OffPathTravelSpeed',
  'Ambush',
  'GatherYieldLuck',
  'EquipmentDropRateBoost',
  'ItemDropRateBoost',
  'SkillRepeatChance',
  'CoverThreshold',
  'DebuffPotency',
];

export const VALID_CARAVAN_TRADE_TYPES: CaravanTradeType[] = ['sell', 'buy'];

export const VALID_NPC_PORTRAIT_FACTIONS: NpcPortraitFaction[] = [
  'Duchy',
  'Elfheim',
  'Fel',
  'Founder',
  'Goblem',
  'Akroki',
  'Orcwell',
  'Larsia',
  'Neutral',
];

export const VALID_SKILL_TREE_ROWS: SkillTreeRow[] = [
  'Abilities',
  'Weapon Arts',
  'Shield Arts',
  'Swashbuckler',
  'Bastion',
  'Marksmanship',
  'Nature',
  'Stalker',
  'Wayfinder',
  'Fieldcraft',
  'Fortune',
  'Treasure Hunter',
  'Dungeon Delver',
  'Evocation',
  'Spellweaving',
  'Arcanist',
  'Celestar',
  'Restoration',
  'Divine Might',
  'Lifegiver',
  'Templar',
];
