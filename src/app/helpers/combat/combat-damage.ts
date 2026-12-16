import {
  combatantIsDead,
  combatCombatantTakeDamage,
} from '@helpers/combat/combat-combatant-hp';
import {
  combatBulwarkBearer,
  combatBulwarkShare,
  combatRecordBacklashHealing,
} from '@helpers/combat/combat-curse';
import {
  combatDealTechniqueDamage,
  combatReflectedDamage,
  techniqueDealsDamage,
  techniqueHasAttribute,
} from '@helpers/combat/combat-damage-amount';
import { combatantDamageEventEmit } from '@helpers/combat/combat-damage-events';
import {
  combatTechniqueElements,
  elementalDamageText,
} from '@helpers/combat/combat-element';
import {
  combatantMessageToken,
  combatantStatusText,
  combatFormatMessage,
  combatMessageLog,
} from '@helpers/combat/combat-log';
import { combatTryApplyTechniqueStatusEffect } from '@helpers/combat/combat-statuseffects-technique';
import {
  combatSummonMonster,
  combatSummonPick,
} from '@helpers/combat/combat-summon';
import { getEntry } from '@helpers/content/content';
import { luckRollSucceeds } from '@helpers/hero/luck';
import {
  skillTechniqueDamageScalingStat,
  skillTechniqueWithStatBonuses,
} from '@helpers/hero/skill';
import { t } from '@helpers/i18n/i18n';
import { contentName, contentNestedText } from '@helpers/i18n/i18n-content';
import { rngRun } from '@helpers/rng-run';
import { runStatsRecordHit } from '@helpers/run-stats/run-stats-combat';
import type {
  Combat,
  Combatant,
  CombatTechniqueDamage,
  CombatTechniqueOutcome,
  EquipmentSkill,
  EquipmentSkillContent,
  EquipmentSkillContentTechnique,
  GameElement,
  GameStat,
  StatBlock,
} from '@interfaces';
import { sum } from 'es-toolkit/compat';

export function combatDamageElements(
  attacker: Combatant,
  technique: EquipmentSkillContentTechnique,
): GameElement[] {
  return techniqueDealsDamage(technique)
    ? combatTechniqueElements(attacker, technique)
    : [];
}

export function getCombatantBaseStatDamageForTechnique(
  combatant: Combatant,
  skill: EquipmentSkill,
  technique: EquipmentSkillContentTechnique,
  stat: GameStat,
): number {
  const baseCheckMultiplier = technique.damageScaling[stat] ?? 0;
  if (baseCheckMultiplier === 0) return 0;

  const baseMultiplier = skillTechniqueDamageScalingStat(
    skill,
    technique,
    stat,
  );

  return combatant.totalStats[stat] * baseMultiplier;
}

// Defense weighting stays on the base technique, so a bonus adds damage without changing which defense applies.
export function getCombatantBaseDamageForTechnique(
  combatant: Combatant,
  skill: EquipmentSkill,
  technique: EquipmentSkillContentTechnique,
): number {
  const scaled = skillTechniqueWithStatBonuses(
    skill,
    technique,
    combatant.skillStatBonuses,
  );

  return sum(
    (Object.keys(scaled.damageScaling) as GameStat[]).map((stat) =>
      getCombatantBaseStatDamageForTechnique(combatant, skill, scaled, stat),
    ),
  );
}

// Scales off the target's own stats, and a recast tops the shield up rather than stacking it.
function combatShieldTarget(
  target: Combatant,
  skill: EquipmentSkill,
  technique: EquipmentSkillContentTechnique,
): number {
  const before = target.shield ?? 0;
  const shield = Math.floor(
    getCombatantBaseDamageForTechnique(target, skill, technique),
  );
  target.shield = Math.max(before, shield);

  const gained = target.shield - before;
  if (gained > 0) combatantDamageEventEmit(target.id, gained, 'shield');
  return gained;
}

function combatTargetDodges(
  combat: Combat,
  combatant: Combatant,
  target: Combatant,
  skill: EquipmentSkill,
  technique: EquipmentSkillContentTechnique,
): boolean {
  if (
    !techniqueHasAttribute(technique, 'AllowLuckDodge') ||
    !luckRollSucceeds(target.totalStats.Luck, rngRun('combat'))
  ) {
    return false;
  }

  combatMessageLog(
    combat,
    t('combatDamage.dodgesS', {
      target: combatantMessageToken(target),
      combatant: combatantMessageToken(combatant),
      name: contentName(skill),
    }),
    target,
  );
  combatantDamageEventEmit(target.id, 0, 'miss');
  return true;
}

// The bearer's own defenses apply to their share, and it's logged as its own hit.
function combatApplyBulwark(
  combat: Combat,
  attacker: Combatant,
  bearer: Combatant,
  target: Combatant,
  technique: EquipmentSkillContentTechnique,
  share: number,
): void {
  const applied = combatDealTechniqueDamage(
    combat,
    attacker,
    bearer,
    technique,
    share,
    combatDamageElements(attacker, technique),
    false,
  );
  if (applied.hpChange) {
    runStatsRecordHit(combat, attacker, bearer, {
      change: applied.hpChange,
      prevented: applied.prevented,
    });
  }
  combatMessageLog(
    combat,
    t('combatCurse.bulwark', {
      combatant: combatantMessageToken(bearer),
      target: combatantMessageToken(target),
      damage: applied.dealt.toLocaleString(),
      combatant2: combatantStatusText(bearer),
    }),
    bearer,
  );
  if (combatantIsDead(bearer)) {
    combatMessageLog(
      combat,
      t('combatDamage.hasBeenDefeated', {
        target: combatantMessageToken(bearer),
      }),
    );
  }
}

function combatTechniqueHit(
  combat: Combat,
  combatant: Combatant,
  target: Combatant,
  skill: EquipmentSkill,
  technique: EquipmentSkillContentTechnique,
): CombatTechniqueOutcome {
  const baseDamage = getCombatantBaseDamageForTechnique(
    combatant,
    skill,
    technique,
  );
  const elements = combatDamageElements(combatant, technique);
  const isCriticalHit =
    baseDamage > 0 &&
    techniqueHasAttribute(technique, 'DamagesTarget') &&
    luckRollSucceeds(combatant.totalStats.Luck, rngRun('combat'));

  let damage = 0;
  let retaliationDamage = 0;
  let applied: CombatTechniqueDamage | undefined;
  let bulwark: CombatTechniqueOutcome['bulwark'];
  if (techniqueHasAttribute(technique, 'ShieldsTarget')) {
    damage = combatShieldTarget(target, skill, technique);
  } else if (baseDamage > 0) {
    const bearer = techniqueHasAttribute(technique, 'DamagesTarget')
      ? combatBulwarkBearer(combat, combatant, target)
      : undefined;
    const share = bearer ? combatBulwarkShare(bearer, baseDamage) : 0;
    applied = combatDealTechniqueDamage(
      combat,
      combatant,
      target,
      technique,
      baseDamage - share,
      elements,
      isCriticalHit,
    );
    damage = applied.dealt;
    retaliationDamage = combatReflectedDamage(target, technique, damage);
    if (bearer && share > 0) bulwark = { bearer, share };
  }

  const summonId = combatSummonPick(technique.summonMonsterIds ?? []);
  const summon = summonId
    ? combatSummonMonster(combat, combatant, summonId)
    : undefined;

  return {
    damage,
    damageText: elementalDamageText(damage, elements),
    isCriticalHit,
    retaliationDamage,
    summon,
    hpChange: applied?.hpChange,
    prevented: applied?.prevented ?? 0,
    bulwark,
  };
}

function combatLogTechniqueMessage(
  combat: Combat,
  combatant: Combatant,
  target: Combatant,
  skill: EquipmentSkill,
  technique: EquipmentSkillContentTechnique,
  outcome: CombatTechniqueOutcome,
): void {
  if (!technique.combatMessage) return;

  // Echoed techniques belong to another skill, so their text is keyed under that one.
  const owner = technique.echoOf
    ? (getEntry<EquipmentSkillContent>(technique.echoOf) ?? skill)
    : skill;
  const template = contentNestedText(
    owner,
    'combatMessage',
    technique.combatMessage,
  );
  const message = combatFormatMessage(template, {
    combat,
    skill: { ...skill, name: contentName(skill) },
    technique,
    damage: outcome.damage.toLocaleString(),
    absdamage: Math.abs(outcome.damage).toLocaleString(),
    damageText: outcome.damageText,
    combatant: { ...combatant, name: combatantMessageToken(combatant) },
    target: { ...target, name: combatantMessageToken(target) },
    summon: outcome.summon
      ? { ...outcome.summon, name: combatantMessageToken(outcome.summon) }
      : undefined,
    combatantStatus: combatantStatusText(combatant),
    targetStatus: combatantStatusText(target),
  });
  const critSuffix = outcome.isCriticalHit
    ? ` ${t('combatDamage.criticalHit')}`
    : '';
  combatMessageLog(combat, `${message}${critSuffix}`, target);
}

// The reflecting target is the source, so it's credited with the damage and any kill.
function combatApplyRetaliation(
  combat: Combat,
  combatant: Combatant,
  source: Combatant,
  damage: number,
): void {
  if (damage <= 0) return;

  const change = combatCombatantTakeDamage(combatant, damage);
  runStatsRecordHit(combat, source, combatant, { change });
  combatMessageLog(
    combat,
    t('combatDamage.tookDamageInRetaliation', {
      combatant: combatantMessageToken(combatant),
      damage: damage.toLocaleString(),
      combatant2: combatantStatusText(combatant),
    }),
    combatant,
  );
  if (
    combatant.isEnemy &&
    combatantIsDead(combatant) &&
    combat.heroes.includes(source)
  ) {
    combat.heroRetaliationKill = true;
  }
}

export function combatApplySkillToTarget(
  combat: Combat,
  combatant: Combatant,
  target: Combatant,
  skill: EquipmentSkill,
  technique: EquipmentSkillContentTechnique,
  capturedCreatorStats?: StatBlock,
): void {
  if (combatTargetDodges(combat, combatant, target, skill, technique)) return;

  const outcome = combatTechniqueHit(
    combat,
    combatant,
    target,
    skill,
    technique,
  );
  combatLogTechniqueMessage(
    combat,
    combatant,
    target,
    skill,
    technique,
    outcome,
  );
  if (outcome.hpChange) {
    runStatsRecordHit(combat, combatant, target, {
      change: outcome.hpChange,
      prevented: outcome.prevented,
      skillFamily: skill.family,
      isCriticalHit: outcome.isCriticalHit && outcome.hpChange.hpDelta > 0,
    });
    combatRecordBacklashHealing(combat, target, outcome.hpChange);
  }
  if (outcome.bulwark) {
    const { bearer, share } = outcome.bulwark;
    combatApplyBulwark(combat, combatant, bearer, target, technique, share);
  }
  combatApplyRetaliation(combat, combatant, target, outcome.retaliationDamage);

  (technique.statusEffects || []).forEach((application) =>
    combatTryApplyTechniqueStatusEffect(
      combat,
      combatant,
      target,
      skill,
      application,
      capturedCreatorStats,
    ),
  );

  if (combatantIsDead(target)) {
    combatMessageLog(
      combat,
      t('combatDamage.hasBeenDefeated', {
        target: combatantMessageToken(target),
      }),
    );
  }
}
