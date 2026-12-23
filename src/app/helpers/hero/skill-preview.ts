import {
  combatDamageElements,
  getCombatantBaseDamageForTechnique,
} from '@helpers/combat/combat-damage';
import { techniqueHasAttribute } from '@helpers/combat/combat-damage-amount';
import { elementalBoonMultiplier } from '@helpers/combat/combat-element';
import { combatFormatMessage } from '@helpers/combat/combat-log';
import { SKILL_MAX_ALLY_TARGETS } from '@helpers/config';
import {
  skillTechniqueGeneratedElements,
  skillTechniqueNumTargets,
  skillTechniqueStatScaling,
  skillTechniqueStatusEffectChance,
  skillTechniqueStatusEffectDuration,
  skillTechniqueWithStatBonuses,
} from '@helpers/hero/skill';
import { enumLabel, i18nNumber, t, tPlural } from '@helpers/i18n/i18n';
import {
  contentDescription,
  contentNameById,
  contentNestedText,
} from '@helpers/i18n/i18n-content';
import type {
  Combatant,
  EquipmentSkillContent,
  EquipmentSkillContentTechnique,
  EquipmentSkillTargetBehaviorData,
  GameElement,
  SkillTechniqueKind,
  SkillTechniquePreview,
  SkillTechniqueStatusPreview,
} from '@interfaces';
import { sumBy } from 'es-toolkit/compat';

// Mirrors the live combat formula but skips target-side mitigation (no target chosen yet); for tooltip previews only.
export function skillTechniquePreviewValue(
  combatant: Combatant,
  skill: EquipmentSkillContent,
  technique: EquipmentSkillContentTechnique,
): number {
  const total =
    getCombatantBaseDamageForTechnique(combatant, skill, technique) *
    elementalBoonMultiplier(
      combatant,
      combatDamageElements(combatant, technique),
    );

  return Math.max(0, Math.floor(total));
}

// Combat treats non-zero damageScaling as damage unless HealsTarget flips the sign.
export function skillTechniqueKind(
  technique: EquipmentSkillContentTechnique,
): SkillTechniqueKind {
  const scales = skillTechniqueStatScaling(technique).length > 0;

  if ((technique.summonMonsterIds ?? []).length > 0) return 'Summon';
  if (techniqueHasAttribute(technique, 'HealsTarget')) return 'Heal';
  if (techniqueHasAttribute(technique, 'RestoresTargetEnergy'))
    return 'Restore';
  if (techniqueHasAttribute(technique, 'DrainsTargetEnergy')) return 'Drain';
  if (techniqueHasAttribute(technique, 'ShieldsTarget')) return 'Shield';
  if (techniqueHasAttribute(technique, 'DamagesTarget') || scales) {
    return 'Damage';
  }
  if (techniqueHasAttribute(technique, 'Buff')) return 'Buff';
  if (techniqueHasAttribute(technique, 'Debuff')) return 'Debuff';
  return 'Effect';
}

export function skillTechniqueTargeting(
  skill: EquipmentSkillContent,
  technique: EquipmentSkillContentTechnique,
): string {
  const count = skillTechniqueNumTargets(skill, technique);

  switch (technique.targetType) {
    case 'Self':
      return t('skill.target.self');
    case 'All':
      return t('skill.target.all');
    case 'Allies':
      if (count >= SKILL_MAX_ALLY_TARGETS) return t('skill.target.allAllies');
      return tPlural('skill.target.allies', count);
    default:
      return tPlural('skill.target.enemies', count);
  }
}

function skillTargetBehaviorCondition(
  behavior: EquipmentSkillTargetBehaviorData,
): string[] {
  const effectName = () =>
    contentNameById(behavior.statusEffectId ?? '') ??
    t('skillPreview.aStatusEffect');

  switch (behavior.behavior) {
    case 'NotMaxHealth':
      return [t('skillPreview.onlyIfWounded')];
    case 'NotMaxEnergy':
      return [t('skillPreview.onlyIfMissingEp')];
    case 'IfStatusEffect':
      return [t('skillPreview.onlyIfItHas', { effectName: effectName() })];
    case 'IfNotStatusEffect':
      return [t('skillPreview.onlyIfItLacks', { effectName: effectName() })];
    case 'IfNoSideStatusEffect':
      return [
        t('skillPreview.onlyIfNoneOnSideHas', { effectName: effectName() }),
      ];
    case 'IfNoSummon':
      return [t('skillPreview.onlyIfNoSummon')];
    case 'IfNoShield':
      return [t('skillPreview.onlyIfUnshielded')];
    case 'PreferHeroes':
      return [t('skillPreview.heroesFirst')];
    default:
      return [];
  }
}

function skillTechniqueStatusPreviews(
  skill: EquipmentSkillContent,
  technique: EquipmentSkillContentTechnique,
): SkillTechniqueStatusPreview[] {
  return technique.statusEffects.map((application) => ({
    statusEffectId: application.statusEffectId,
    name:
      contentNameById(application.statusEffectId) ??
      t('skillPreview.unknownEffect'),
    chance: skillTechniqueStatusEffectChance(skill, application),
    duration: skillTechniqueStatusEffectDuration(skill, application),
  }));
}

function skillTechniqueSummonName(
  skill: EquipmentSkillContent,
  technique: EquipmentSkillContentTechnique,
): string | undefined {
  const ids = technique.summonMonsterIds ?? [];
  if (ids.length === 1) return contentNameById(ids[0]);
  return technique.summonLabel
    ? contentNestedText(skill, 'summonLabel', technique.summonLabel)
    : undefined;
}

function skillTechniquePreview(
  combatant: Combatant,
  skill: EquipmentSkillContent,
  technique: EquipmentSkillContentTechnique,
  generatedElements: GameElement[],
): SkillTechniquePreview {
  const kind = skillTechniqueKind(technique);
  const damageElements = combatDamageElements(combatant, technique);
  const hasAmount = ['Damage', 'Heal', 'Restore', 'Drain'].includes(kind);

  return {
    kind,
    amount: hasAmount
      ? skillTechniquePreviewValue(combatant, skill, technique)
      : 0,
    targeting: skillTechniqueTargeting(skill, technique),
    conditions: technique.targetBehaviors.flatMap(skillTargetBehaviorCondition),
    scaling: skillTechniqueStatScaling(
      skillTechniqueWithStatBonuses(
        skill,
        technique,
        combatant.skillStatBonuses,
      ),
    ),
    elements: damageElements.length > 0 ? damageElements : technique.elements,
    generatedElements,
    statusEffects: skillTechniqueStatusPreviews(skill, technique),
    accuracy: techniqueHasAttribute(technique, 'NeverMisses')
      ? 100
      : technique.accuracy,
    summonName: skillTechniqueSummonName(skill, technique),
  };
}

export function skillTechniquePreviews(
  combatant: Combatant,
  skill: EquipmentSkillContent,
): SkillTechniquePreview[] {
  const generated = skillTechniqueGeneratedElements(skill);
  return skill.techniques.map((technique, i) =>
    skillTechniquePreview(combatant, skill, technique, generated[i]),
  );
}

// Damage total, or heal total for pure-heal skills - never both summed.
function skillDescriptionValue(
  combatant: Combatant,
  skill: EquipmentSkillContent,
): number {
  const kinds = skill.techniques.map(skillTechniqueKind);
  let valuedKind = '';

  if (kinds.includes('Heal')) valuedKind = 'Heal';
  if (kinds.includes('Drain')) valuedKind = 'Drain';
  if (kinds.includes('Damage')) valuedKind = 'Damage';
  if (kinds.includes('Restore')) valuedKind = 'Restore';

  return sumBy(skill.techniques, (technique) =>
    skillTechniqueKind(technique) === valuedKind
      ? skillTechniquePreviewValue(combatant, skill, technique)
      : 0,
  );
}

export function skillDescriptionWithPreview(
  combatant: Combatant,
  skill: EquipmentSkillContent,
): string {
  const description = contentDescription(skill);
  if (skill.techniques.length === 0) return description;

  return combatFormatMessage(description, {
    value: i18nNumber(skillDescriptionValue(combatant, skill)),
  });
}

export function skillRequiredWeaponTypesLabel(
  skill: EquipmentSkillContent,
): string {
  return skill.requiredWeaponTypes
    .map((type) => enumLabel('equipmentType', type))
    .join(', ');
}
