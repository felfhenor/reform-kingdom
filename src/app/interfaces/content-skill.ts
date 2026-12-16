import type { HasSprite } from '@interfaces/artable';
import type { StatusEffectId } from '@interfaces/content-statuseffect';
import type { HasRarity } from '@interfaces/droppable';
import type { ElementBlock, GameElement } from '@interfaces/element';
import type { EquipmentItemType } from '@interfaces/equipment';
import type { HeroEffectSkillModifier } from '@interfaces/hero-effect';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { StatBlock } from '@interfaces/stat';
import type { HasDescription, HasPostFel } from '@interfaces/traits';

export type SkillId = Branded<string, 'SkillId'>;

export type SkillContent = IsContentItem &
  HasDescription & {
    id: SkillId;
  };

export type EquipmentSkillTargetBehavior =
  | 'Always'
  | 'ZeroHealth'
  | 'NotZeroHealth'
  | 'ZeroEnergy'
  | 'NotZeroEnergy'
  | 'NotMaxHealth'
  | 'NotMaxEnergy'
  | 'IfStatusEffect'
  | 'IfNotStatusEffect'
  | 'IfNoSideStatusEffect'
  | 'IfNoSummon'
  | 'IfNoShield'
  | 'PreferHeroes';

export type EquipmentSkillAttribute =
  | 'BypassDefense'
  | 'NeverMisses'
  | 'DamagesTarget'
  | 'AllowPlink'
  | 'AllowLuckDodge'
  | 'CanBeReflected'
  | 'HealsTarget'
  | 'RestoresTargetEnergy'
  | 'DrainsTargetEnergy'
  | 'ShieldsTarget'
  | 'Buff'
  | 'Debuff'
  // A hero casting this at an enemy monster analyzes it, even on a miss.
  | 'Analyzes';

export type EquipmentSkillTargetType = 'Allies' | 'Enemies' | 'Self' | 'All';

export type EquipmentSkillId = Branded<string, 'EquipmentSkillId'>;

export type EquipmentSkillContentModifiable = {
  techniques: EquipmentSkillContentTechnique[];
  usesPerCombat: -1 | number;
  epCost: number;
};

export type EquipmentSkillTargetBehaviorData = {
  behavior: EquipmentSkillTargetBehavior;

  statusEffectId?: StatusEffectId;
};

export type EquipmentSkillTechniqueStatusEffectApplication = {
  statusEffectId: StatusEffectId;
  chance: number;
  duration: number;
};

export type EquipmentSkillContentTechnique = {
  targets: number;
  targetType: EquipmentSkillTargetType;
  targetBehaviors: EquipmentSkillTargetBehaviorData[];
  damageScaling: StatBlock;
  elements: GameElement[];
  attributes: EquipmentSkillAttribute[];
  statusEffects: EquipmentSkillTechniqueStatusEffectApplication[];
  // Percent chance to hit, rolled alongside the attacker's missChance.
  accuracy: number;
  // One is picked at random per cast. Untyped (not MonsterId) to avoid a circular import.
  summonMonsterIds?: string[];
  // Previews show this instead of the monster's name when the pool has more than one.
  summonLabel?: string;
  // Added by an Echo modifier, from this skill: picks its own targets and logs under that skill's name.
  echoOf?: EquipmentSkillId;

  combatMessage: string;
};

export type EquipmentSkillContent = IsContentItem &
  HasPostFel &
  HasSprite &
  HasDescription &
  HasRarity &
  EquipmentSkillContentModifiable &
  HasDescription & {
    __type: 'skill';
    id: EquipmentSkillId;

    // Weapon types a hero must have equipped to use this skill - e.g. Snipe
    // requires a Bow. Empty means no weapon requirement. Monsters ignore
    // this entirely (they have no equipment).
    requiredWeaponTypes: EquipmentItemType[];

    // Stable identity across tiers (e.g. "Cure I"/"Cure II"/"Cure III" all
    // share family "Cure") and across source (job path vs. equipment-granted).
    family: string;

    // Caster turns before the skill fires; 0 fires immediately.
    delay: number;

    // Hero: only usable from the burst slot. Monster: cast before the weighted roll when affordable.
    special: boolean;

    // Spent from the combat element pool on the cast turn.
    elementCosts: ElementBlock;

    // Caster turns before the skill can be cast again; 0 means no cooldown.
    cooldown: number;
  };

export type EquipmentSkill = EquipmentSkillContent & {
  mods?: Partial<
    EquipmentSkillContentModifiable & {
      statusEffectDurationBoost: Record<StatusEffectId, number>;
      statusEffectChanceBoost: Record<StatusEffectId, number>;
    }
  >;
  // The skill tree modifiers folded into this copy, for its description.
  modifiers?: HeroEffectSkillModifier[];
};
