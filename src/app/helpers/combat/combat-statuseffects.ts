import {
  combatantIsDead,
  combatCombatantTakeDamage,
} from '@helpers/combat/combat-combatant-hp';
import { combatRecordBacklashHealing } from '@helpers/combat/combat-curse';
import {
  elementalDamageText,
  elementalResistMultiplier,
} from '@helpers/combat/combat-element';
import {
  combatantMessageToken,
  combatantStatusText,
  combatFormatMessage,
  combatMessageLog,
} from '@helpers/combat/combat-log';
import { combatCombatantCombatStatSucceedsChance } from '@helpers/combat/combat-stats';
import { STATUS_EFFECT_DEBUFF_MIN_AMOUNT } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import { t } from '@helpers/i18n/i18n';
import { contentName, contentNestedText } from '@helpers/i18n/i18n-content';
import { runStatsRecordHit } from '@helpers/run-stats/run-stats-combat';
import type { Combat, Combatant, CombatStatBlock } from '@interfaces/combat';
import type { MonsterContent } from '@interfaces/content-monster';
import type { EquipmentSkill } from '@interfaces/content-skill';
import type {
  StatusEffect,
  StatusEffectAddCombatStatNumber,
  StatusEffectAddResistance,
  StatusEffectBehavior,
  StatusEffectBehaviorAddStat,
  StatusEffectBehaviorDataChange,
  StatusEffectBehaviorTakeStat,
  StatusEffectBehaviorType,
  StatusEffectContent,
  StatusEffectTag,
  StatusEffectTakeCombatStatNumber,
  StatusEffectTakeResistance,
  StatusEffectTrigger,
} from '@interfaces/content-statuseffect';
import type { ResistanceElement } from '@interfaces/element';
import type { GameStat, StatBlock } from '@interfaces/stat';
import { isNumber, sumBy } from 'es-toolkit/compat';

export function combatCanTakeTurn(combatant: Combatant): boolean {
  return !combatant.statusEffectData.isFrozen;
}

// The highest resistance the combatant has across any of the effect's tags,
// not a sum - stacking multiple tag bonuses on one multi-tag effect would
// let unrelated gear combine into near-guaranteed immunity.
export function statusEffectTagResistance(
  combatant: Combatant,
  tags: StatusEffectTag[],
): number {
  if (tags.length === 0) return 0;
  return Math.max(0, ...tags.map((tag) => combatant.tagResistance?.[tag] ?? 0));
}

export function statusEffectDamage(effect: StatusEffect): number {
  const statBlock = effect.useTargetStats
    ? effect.targetStats
    : effect.creatorStats;

  const amount = Math.floor(
    sumBy(
      Object.keys(effect.statScaling) as GameStat[],
      (stat) => statBlock[stat] * effect.statScaling[stat],
    ),
  );

  return effect.effectType === 'Debuff'
    ? Math.max(STATUS_EFFECT_DEBUFF_MIN_AMOUNT, amount)
    : amount;
}

// An effect at 0 duration is in its final turn and is removed once that turn ends.
export function combatantHasActiveStatusEffect(
  combatant: Combatant,
  statusEffectId: string,
): boolean {
  return combatant.statusEffects.some(
    (s) => s.id === statusEffectId && s.duration > 0,
  );
}

export function combatTickCombatantStatusEffects(
  combat: Combat,
  combatant: Combatant,
  trigger: StatusEffectTrigger,
): void {
  combatant.statusEffects
    .filter((s) => s.trigger === trigger)
    .forEach((eff) => {
      combatTriggerTickStatusEffect(combat, combatant, eff);
      eff.duration--;
    });
}

// Deferred to turn end so a TurnStart effect's last turn still counts for that turn's stun/frozen checks.
export function combatExpireCombatantStatusEffects(
  combat: Combat,
  combatant: Combatant,
): void {
  combatant.statusEffects
    .filter((s) => s.duration <= 0)
    .forEach((eff) => combatRemoveStatusEffect(combat, combatant, eff));
}

function combatRemoveStatusEffect(
  combat: Combat,
  combatant: Combatant,
  statusEffect: StatusEffect,
): void {
  combatTriggerUnapplyStatusEffect(combat, combatant, statusEffect);
  combatant.statusEffects = combatant.statusEffects.filter(
    (s) => s !== statusEffect,
  );
}

export function combatCreateStatusEffect(
  content: StatusEffectContent,
  skill: EquipmentSkill,
  creator: Combatant,
  target: Combatant,
  opts: Partial<StatusEffect>,
  capturedCreatorStats?: StatBlock,
): StatusEffect {
  const baseCreatorStats = capturedCreatorStats || creator.totalStats;

  return {
    duration: 1,
    ...content,
    ...opts,
    creatorStats: { ...baseCreatorStats },
    targetStats: { ...target.totalStats },
  };
}

// Through the real apply path, so an effect's onApply runs and onUnapply has something to undo.
export function combatApplyStartingStatusEffects(
  combat: Combat,
  combatant: Combatant,
  monster: MonsterContent,
): void {
  monster.startingStatusEffects.forEach(({ statusEffectId, duration }) => {
    const content = getEntry<StatusEffectContent>(statusEffectId);
    if (!content) return;
    combatApplyStatusEffectToTarget(combat, combatant, {
      ...content,
      duration,
      creatorStats: { ...combatant.totalStats },
      targetStats: { ...combatant.totalStats },
    });
  });
}

// False when nothing landed: already active, or the debuff was shrugged off.
export function combatApplyStatusEffectToTarget(
  combat: Combat,
  combatant: Combatant,
  statusEffect: StatusEffect,
): boolean {
  if (combatantHasActiveStatusEffect(combatant, statusEffect.id)) return false;

  const shouldIgnoreDebuff = combatCombatantCombatStatSucceedsChance(
    combatant,
    'debuffIgnoreChance',
  );

  if (statusEffect.effectType === 'Debuff' && shouldIgnoreDebuff) {
    combatMessageLog(
      combat,
      t('combatStatuseffects.isShruggedOffBy', {
        name: contentName(statusEffect),
        combatant: combatantMessageToken(combatant),
      }),
      combatant,
    );
    return false;
  }

  const expiringEffect = combatant.statusEffects.find(
    (s) => s.id === statusEffect.id,
  );

  if (expiringEffect) {
    combatRemoveStatusEffect(combat, combatant, expiringEffect);
  }

  combatant.statusEffects.push(statusEffect);
  combatTriggerApplyStatusEffect(combat, combatant, statusEffect);
  return true;
}

export function combatApplyStatDeltaToCombatant(
  combatant: Combatant,
  stat: GameStat,
  value: number,
): void {
  combatant.statBoosts[stat] += value;
  combatant.totalStats[stat] += value;
}

export function combatApplyCombatStatNumberDeltaToCombatant(
  combatant: Combatant,
  stat: keyof CombatStatBlock,
  value: number,
): void {
  const ref = combatant.combatStats[stat];
  if (!isNumber(ref)) return;

  combatant.combatStats[stat] += value;
}

export function combatApplyResistanceDeltaToCombatant(
  combatant: Combatant,
  element: ResistanceElement,
  value: number,
): void {
  combatant.resistance[element] += value;
}

function combatHandleStatusEffectBehaviors(
  combat: Combat,
  combatant: Combatant,
  effect: StatusEffect,
  behavior: StatusEffectBehavior,
  suppressMessages = false,
): void {
  // A fallen combatant can't run off or regenerate, so a kill still counts as one.
  if (
    (behavior.type === 'Flee' || behavior.type === 'HealDamage') &&
    combatantIsDead(combatant)
  )
    return;

  const templateData = {
    damage: 0,
    healing: 0,
    absdamage: 0,
    damageText: elementalDamageText(0, effect.elements),
    combatant,
  };

  const behaviorTypes: Record<StatusEffectBehaviorType, () => void> = {
    SendMessage: () => {},
    Flee: () => {
      combatant.hp = 0;
      combatant.fled = true;
    },
    ModifyStatusEffectData: () => {
      const behaviorData = behavior as StatusEffectBehaviorDataChange;
      const { key, value } = behaviorData;
      combatant.statusEffectData[key] = value;
    },
    HealDamage: () => {
      const healing = statusEffectDamage(effect);
      templateData.healing = healing;

      const change = combatCombatantTakeDamage(combatant, -healing);
      runStatsRecordHit(combat, undefined, combatant, {
        change,
        creditHeroId: effect.creditHeroId,
      });
      combatRecordBacklashHealing(combat, combatant, change);
    },
    TakeDamage: () => {
      const damage = Math.floor(
        statusEffectDamage(effect) *
          elementalResistMultiplier(combatant, effect.elements),
      );
      templateData.damage = damage;
      templateData.absdamage = Math.abs(damage);
      templateData.damageText = elementalDamageText(damage, effect.elements);

      const change = combatCombatantTakeDamage(combatant, damage);
      runStatsRecordHit(combat, undefined, combatant, {
        change,
        creditHeroId: effect.creditHeroId,
      });
    },
    AddDamageToStat: () => {
      const behaviorData = behavior as StatusEffectBehaviorAddStat;

      const damage = statusEffectDamage(effect);
      templateData.damage = damage;

      combatApplyStatDeltaToCombatant(
        combatant,
        behaviorData.modifyStat,
        damage,
      );
    },
    TakeDamageFromStat: () => {
      const behaviorData = behavior as StatusEffectBehaviorTakeStat;

      const damage = statusEffectDamage(effect);
      templateData.damage = damage;

      combatApplyStatDeltaToCombatant(
        combatant,
        behaviorData.modifyStat,
        -damage,
      );
    },
    AddCombatStatNumber: () => {
      const behaviorData = behavior as StatusEffectAddCombatStatNumber;

      combatApplyCombatStatNumberDeltaToCombatant(
        combatant,
        behaviorData.combatStat,
        behaviorData.value,
      );
    },
    TakeCombatStatNumber: () => {
      const behaviorData = behavior as StatusEffectTakeCombatStatNumber;

      combatApplyCombatStatNumberDeltaToCombatant(
        combatant,
        behaviorData.combatStat,
        -behaviorData.value,
      );
    },
    AddResistance: () => {
      const behaviorData = behavior as StatusEffectAddResistance;
      combatApplyResistanceDeltaToCombatant(
        combatant,
        behaviorData.element,
        behaviorData.value,
      );
    },
    TakeResistance: () => {
      const behaviorData = behavior as StatusEffectTakeResistance;
      combatApplyResistanceDeltaToCombatant(
        combatant,
        behaviorData.element,
        -behaviorData.value,
      );
    },
  };

  behaviorTypes[behavior.type]();

  if (!suppressMessages && behavior.combatMessage) {
    // Spread here, not in templateData, so combatant keeps the damage/healing applied above.
    const renderData = {
      ...templateData,
      damage: templateData.damage.toLocaleString(),
      healing: templateData.healing.toLocaleString(),
      absdamage: templateData.absdamage.toLocaleString(),
      combatant: { ...combatant, name: combatantMessageToken(combatant) },
      combatantStatus: combatantStatusText(combatant),
    };
    const message = combatFormatMessage(
      contentNestedText(effect, 'combatMessage', behavior.combatMessage),
      renderData,
    );
    combatMessageLog(combat, message, combatant);
  }
}

function combatTriggerApplyStatusEffect(
  combat: Combat,
  combatant: Combatant,
  statusEffect: StatusEffect,
): void {
  statusEffect.onApply.forEach((beh) =>
    combatHandleStatusEffectBehaviors(combat, combatant, statusEffect, beh),
  );
}

function combatTriggerTickStatusEffect(
  combat: Combat,
  combatant: Combatant,
  statusEffect: StatusEffect,
): void {
  statusEffect.onTick.forEach((beh) =>
    combatHandleStatusEffectBehaviors(combat, combatant, statusEffect, beh),
  );
}

function combatTriggerUnapplyStatusEffect(
  combat: Combat,
  combatant: Combatant,
  statusEffect: StatusEffect,
): void {
  statusEffect.onUnapply.forEach((beh) =>
    combatHandleStatusEffectBehaviors(combat, combatant, statusEffect, beh),
  );
}

export function combatUnapplyAllStatusEffects(
  combat: Combat,
  combatant: Combatant,
): void {
  combatant.statusEffects.forEach((statusEffect) => {
    statusEffect.onUnapply.forEach((beh) =>
      combatHandleStatusEffectBehaviors(
        combat,
        combatant,
        statusEffect,
        beh,
        true,
      ),
    );
  });

  combatant.statusEffects = [];
}
