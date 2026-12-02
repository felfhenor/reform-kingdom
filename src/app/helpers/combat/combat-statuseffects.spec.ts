import {
  COMBATANT_STATUS_MARK,
  combatantMessageToken,
  combatLog,
  combatLogReset,
} from '@helpers/combat/combat-log';
import {
  combatantHasActiveStatusEffect,
  combatApplyStatusEffectToTarget,
  combatExpireCombatantStatusEffects,
  combatTickCombatantStatusEffects,
  combatUnapplyAllStatusEffects,
  statusEffectDamage,
  statusEffectTagResistance,
} from '@helpers/combat/combat-statuseffects';
import { ensureStatusEffect } from '@helpers/content/ensure-statuseffect';
import {
  defaultAffinities,
  defaultStats,
  defaultTagResistances,
} from '@helpers/defaults';
import type {
  Combatant,
  StatusEffect,
  StatusEffectBlock,
  StatusEffectId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { buildCombat, buildTestCombatant } from '@/testing/builders';

// Fixed hp and zeroed combat stats, so effect math starts from a known baseline.
function buildCombatant(overrides: Partial<Combatant> = {}): Combatant {
  return buildTestCombatant({ name: 'Ashen', ...overrides });
}

function withTagResistance(resistances: Partial<StatusEffectBlock>) {
  return buildCombatant({
    tagResistance: { ...defaultTagResistances(), ...resistances },
  });
}

describe('statusEffectTagResistance', () => {
  it('returns 0 when the effect has no tags', () => {
    const combatant = withTagResistance({ Stun: 50 });
    expect(statusEffectTagResistance(combatant, [])).toBe(0);
  });

  it('returns the matching resistance for a single-tag effect', () => {
    const combatant = withTagResistance({ Poison: 6 });
    expect(statusEffectTagResistance(combatant, ['Poison'])).toBe(6);
  });

  it('returns the highest resistance across a multi-tag effect, not the sum', () => {
    const combatant = withTagResistance({ StatDown: 3, Accuracy: 8 });
    expect(statusEffectTagResistance(combatant, ['StatDown', 'Accuracy'])).toBe(
      8,
    );
  });

  it('returns 0 for a tag the combatant has no resistance to', () => {
    const combatant = withTagResistance({});
    expect(statusEffectTagResistance(combatant, ['Stun'])).toBe(0);
  });
});

describe('statusEffectDamage', () => {
  const weakEffect = (
    effectType: StatusEffect['effectType'],
  ): StatusEffect => ({
    ...ensureStatusEffect({
      id: 'weak' as StatusEffectId,
      name: 'Weak',
      effectType,
      statScaling: { ...defaultStats(), Vitality: 0.3 },
    }),
    duration: 1,
    creatorStats: { ...defaultStats(), Vitality: 2 },
    targetStats: defaultStats(),
  });

  it('floors a debuff at 1 so it never lands as -0', () => {
    expect(statusEffectDamage(weakEffect('Debuff'))).toBe(1);
  });

  it('leaves non-debuffs unclamped', () => {
    expect(statusEffectDamage(weakEffect('Buff'))).toBe(0);
  });

  it('round-trips a stat-down debuff to the original stat on unapply', () => {
    const combatant = buildCombatant();
    const effect: StatusEffect = {
      ...weakEffect('Debuff'),
      onApply: [{ type: 'TakeDamageFromStat', modifyStat: 'Vitality' }],
      onUnapply: [{ type: 'AddDamageToStat', modifyStat: 'Vitality' }],
    };
    const before = combatant.totalStats.Vitality;
    const combat = buildCombat({ heroes: [combatant] });

    combatApplyStatusEffectToTarget(combat, combatant, effect);
    expect(combatant.totalStats.Vitality).toBe(before - 1);

    combatUnapplyAllStatusEffects(combat, combatant);
    expect(combatant.totalStats.Vitality).toBe(before);
  });
});

describe('combatApplyStatusEffectToTarget combat message rendering', () => {
  beforeEach(() => {
    combatLogReset();
  });

  it('embeds the combatant id token (not the raw name) and reflects post-effect HP', () => {
    const combatant = buildCombatant();
    const combat = buildCombat({ heroes: [combatant] });
    const statusEffect: StatusEffect = {
      ...ensureStatusEffect({
        id: 'burn' as StatusEffectId,
        name: 'Burn',
        effectType: 'Debuff',
        onApply: [
          {
            type: 'TakeDamage',
            combatMessage:
              '**{{ combatant.name }}** is burning for {{ damage }} damage {{ combatantStatus }}.',
          },
        ],
        statScaling: { ...defaultStats(), Strength: 1 },
      }),
      duration: 1,
      creatorStats: { ...defaultStats(), Strength: 10 },
      targetStats: defaultStats(),
    };

    combatApplyStatusEffectToTarget(combat, combatant, statusEffect);

    // Proves the id token (not the raw name) is embedded, that combatant.hp
    // reflects the just-applied burn damage rather than a stale snapshot, and
    // that the bolded id token got its icon token hoisted in front of it.
    expect(combatLog()[0].message).toBe(
      `@@icon-combatant-1@@**${combatantMessageToken(combatant)}** is burning for 10 damage ${COMBATANT_STATUS_MARK}[90&#x2F;100 HP] [10&#x2F;100 EP]${COMBATANT_STATUS_MARK}.`,
    );
  });
});

describe('elemental damage-over-time', () => {
  beforeEach(() => {
    combatLogReset();
  });

  it("reduces an elemental tick by the target's resistance, floored, and names the element", () => {
    const combatant = buildCombatant({
      resistance: { ...defaultAffinities(), Fire: 25 },
    });
    const statusEffect: StatusEffect = {
      ...ensureStatusEffect({
        id: 'burn' as StatusEffectId,
        name: 'Burn',
        effectType: 'Debuff',
        elements: ['Fire'],
        onApply: [{ type: 'TakeDamage', combatMessage: '{{ damageText }}' }],
        statScaling: { ...defaultStats(), Strength: 1 },
      }),
      duration: 1,
      creatorStats: { ...defaultStats(), Strength: 9 },
      targetStats: defaultStats(),
    };

    combatApplyStatusEffectToTarget(
      buildCombat({ heroes: [combatant] }),
      combatant,
      statusEffect,
    );

    // 9 * 0.75 = 6.75 -> 6.
    expect(combatant.hp).toBe(94);
    expect(combatLog()[0].message).toBe('6 Fire damage');
  });
});

describe('status effect ticking and expiry', () => {
  function buildStunned(duration: number): StatusEffect {
    return {
      ...ensureStatusEffect({
        id: 'stunned' as StatusEffectId,
        name: 'Stunned',
        effectType: 'Debuff',
        onApply: [
          { type: 'AddCombatStatNumber', combatStat: 'stunChance', value: 100 },
        ],
        onUnapply: [
          {
            type: 'TakeCombatStatNumber',
            combatStat: 'stunChance',
            value: 100,
          },
        ],
      }),
      duration,
      creatorStats: defaultStats(),
      targetStats: defaultStats(),
    };
  }

  const combat = buildCombat();

  it('keeps a 1-turn effect applied through its final turn until it expires', () => {
    const combatant = buildCombatant();
    combatApplyStatusEffectToTarget(combat, combatant, buildStunned(1));

    combatTickCombatantStatusEffects(combat, combatant, 'TurnStart');

    expect(combatant.combatStats.stunChance).toBe(100);
    expect(combatantHasActiveStatusEffect(combatant, 'stunned')).toBe(false);

    combatExpireCombatantStatusEffects(combat, combatant);

    expect(combatant.combatStats.stunChance).toBe(0);
    expect(combatant.statusEffects).toEqual([]);
  });

  it('only ticks effects matching the trigger', () => {
    const combatant = buildCombatant();
    combatApplyStatusEffectToTarget(combat, combatant, buildStunned(2));

    combatTickCombatantStatusEffects(combat, combatant, 'TurnEnd');

    expect(combatant.statusEffects[0].duration).toBe(2);
  });

  it('replaces an effect in its final turn instead of refusing the reapplication', () => {
    const combatant = buildCombatant();
    combatApplyStatusEffectToTarget(combat, combatant, buildStunned(1));
    combatTickCombatantStatusEffects(combat, combatant, 'TurnStart');

    combatApplyStatusEffectToTarget(combat, combatant, buildStunned(3));
    combatExpireCombatantStatusEffects(combat, combatant);

    expect(combatant.statusEffects.map((s) => s.duration)).toEqual([3]);
    expect(combatant.combatStats.stunChance).toBe(100);
  });

  it('refuses to stack an effect that is still active', () => {
    const combatant = buildCombatant();
    combatApplyStatusEffectToTarget(combat, combatant, buildStunned(2));
    combatApplyStatusEffectToTarget(combat, combatant, buildStunned(3));

    expect(combatant.statusEffects.map((s) => s.duration)).toEqual([2]);
    expect(combatant.combatStats.stunChance).toBe(100);
  });

  it('clears effects when unapplying all, so they cannot be unapplied twice', () => {
    const combatant = buildCombatant();
    combatApplyStatusEffectToTarget(combat, combatant, buildStunned(1));

    combatUnapplyAllStatusEffects(combat, combatant);
    combatTickCombatantStatusEffects(combat, combatant, 'TurnStart');
    combatExpireCombatantStatusEffects(combat, combatant);

    expect(combatant.statusEffects).toEqual([]);
    expect(combatant.combatStats.stunChance).toBe(0);
  });
});
