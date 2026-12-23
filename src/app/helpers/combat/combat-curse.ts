import {
  combatantIsDead,
  combatCombatantTakeDamage,
} from '@helpers/combat/combat-combatant-hp';
import {
  combatantMessageToken,
  combatantStatusText,
  combatMessageLog,
} from '@helpers/combat/combat-log';
import {
  combatApplyStatusEffectToTarget,
  combatCanTakeTurn,
} from '@helpers/combat/combat-statuseffects';
import { getEntriesByType } from '@helpers/content/content';
import { i18nNumber, t } from '@helpers/i18n/i18n';
import { rngChoice } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import { runStatsRecordHit } from '@helpers/run-stats/run-stats-combat';
import type {
  Combat,
  Combatant,
  CombatHpChange,
  CurseKind,
  EquipmentSkillId,
  StatusEffectContent,
} from '@interfaces';

export function combatantCurseValue(
  combatant: Combatant,
  curse: CurseKind,
): number {
  return combatant.curses?.[curse] ?? 0;
}

function combatCursedHeroes(combat: Combat, curse: CurseKind): Combatant[] {
  return combat.heroes.filter(
    (hero) => !combatantIsDead(hero) && combatantCurseValue(hero, curse) > 0,
  );
}

function percentOfAmount(amount: number, percent: number): number {
  return Math.floor((amount * percent) / 100);
}

// A stunned or attacking bearer can't step in, and nobody bears their own hit.
export function combatBulwarkBearer(
  combat: Combat,
  attacker: Combatant,
  target: Combatant,
): Combatant | undefined {
  if (target.isEnemy) return undefined;
  return combatCursedHeroes(combat, 'Bulwark').find(
    (hero) => hero !== target && hero !== attacker && combatCanTakeTurn(hero),
  );
}

export function combatBulwarkShare(bearer: Combatant, damage: number): number {
  return percentOfAmount(damage, combatantCurseValue(bearer, 'Bulwark'));
}

export function combatRecordBacklashHealing(
  combat: Combat,
  target: Combatant,
  change: CombatHpChange,
): void {
  if (target.isEnemy || change.hpDelta >= 0) return;
  combatCursedHeroes(combat, 'Backlash').forEach((hero) => {
    hero.backlashHealing = (hero.backlashHealing ?? 0) - change.hpDelta;
  });
}

export function combatApplyBacklash(
  combat: Combat,
  combatant: Combatant,
): void {
  const damage = percentOfAmount(
    combatant.backlashHealing ?? 0,
    combatantCurseValue(combatant, 'Backlash'),
  );
  combatant.backlashHealing = 0;
  if (damage <= 0 || combatantIsDead(combatant)) return;

  const change = combatCombatantTakeDamage(combatant, damage);
  runStatsRecordHit(combat, undefined, combatant, { change });
  combatMessageLog(
    combat,
    t('combatCurse.backlash', {
      combatant: combatantMessageToken(combatant),
      damage: i18nNumber(damage),
      combatant2: combatantStatusText(combatant),
    }),
    combatant,
  );
}

// Attack always stays, and a hero never forgets their last skill.
export function combatantForgetSkills(combatant: Combatant): void {
  const count = combatantCurseValue(combatant, 'Forgetful');
  for (let i = 0; i < count; i++) {
    const forgettable = [
      ...combatant.skillIds.filter((id) => id !== 'Attack'),
      ...combatant.skillRefs.map((skill) => skill.id),
    ];
    if (forgettable.length === 0) return;
    if (combatant.skillIds.length + combatant.skillRefs.length <= 1) return;

    const forgotten: EquipmentSkillId = rngChoice(
      forgettable,
      rngRun('combat'),
    );
    combatant.skillIds = combatant.skillIds.filter((id) => id !== forgotten);
    combatant.skillRefs = combatant.skillRefs.filter(
      (skill) => skill.id !== forgotten,
    );
  }
}

// A fresh pick every fight, from every pre-Fel debuff in content.
export function combatApplyHaunted(combat: Combat, combatant: Combatant): void {
  const duration = combatantCurseValue(combatant, 'Haunted');
  const debuffs = getEntriesByType<StatusEffectContent>('statuseffect').filter(
    (effect) => effect.effectType === 'Debuff' && !effect.postFel,
  );
  if (duration <= 0 || debuffs.length === 0) return;

  combatApplyStatusEffectToTarget(combat, combatant, {
    ...rngChoice(debuffs, rngRun('combat')),
    duration,
    creatorStats: { ...combatant.totalStats },
    targetStats: { ...combatant.totalStats },
  });
}
