// @vitest-environment jsdom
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
  defaultResistances,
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
  it('returns the highest resistance across a multi-tag effect, not the sum, and 0 with no tags', () => {
    const combatant = withTagResistance({ StatDown: 3, Accuracy: 8 });
    expect(statusEffectTagResistance(combatant, ['StatDown', 'Accuracy'])).toBe(
      8,
    );
    expect(statusEffectTagResistance(combatant, [])).toBe(0);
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

  it.each([
    [
      'floors a debuff at 1 so it never lands as -0',
      { effectType: 'Debuff', expected: 1 },
    ],
    ['leaves non-debuffs unclamped', { effectType: 'Buff', expected: 0 }],
  ] as const)('%s', (_title, { effectType, expected }) => {
    expect(statusEffectDamage(weakEffect(effectType))).toBe(expected);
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

  it('round-trips resistance changes on unapply', () => {
    const combatant = buildCombatant({ resistance: defaultResistances() });
    const effect: StatusEffect = {
      ...weakEffect('Buff'),
      onApply: [
        { type: 'AddResistance', element: 'Physical', value: 40 },
        { type: 'TakeResistance', element: 'Fire', value: 15 },
      ],
      onUnapply: [
        { type: 'TakeResistance', element: 'Physical', value: 40 },
        { type: 'AddResistance', element: 'Fire', value: 15 },
      ],
    };
    const combat = buildCombat({ heroes: [combatant] });

    combatApplyStatusEffectToTarget(combat, combatant, effect);
    expect(combatant.resistance).toMatchObject({ Physical: 40, Fire: -15 });

    combatUnapplyAllStatusEffects(combat, combatant);
    expect(combatant.resistance).toEqual(defaultResistances());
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
      resistance: { ...defaultResistances(), Fire: 25 },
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

  it("reduces a non-elemental tick by the target's Physical resistance", () => {
    const combatant = buildCombatant({
      resistance: { ...defaultResistances(), Fire: 50, Physical: 50 },
    });
    const statusEffect: StatusEffect = {
      ...ensureStatusEffect({
        id: 'wound' as StatusEffectId,
        name: 'Wound',
        effectType: 'Debuff',
        elements: [],
        onApply: [{ type: 'TakeDamage', combatMessage: '{{ damageText }}' }],
        statScaling: { ...defaultStats(), Strength: 1 },
      }),
      duration: 1,
      creatorStats: { ...defaultStats(), Strength: 10 },
      targetStats: defaultStats(),
    };

    combatApplyStatusEffectToTarget(
      buildCombat({ heroes: [combatant] }),
      combatant,
      statusEffect,
    );

    expect(combatant.hp).toBe(95);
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

  it('does not heal a combatant killed by an earlier tick in the same phase', () => {
    const buildTicking = (
      id: string,
      type: 'TakeDamage' | 'HealDamage',
    ): StatusEffect => ({
      ...ensureStatusEffect({
        id: id as StatusEffectId,
        onTick: [{ type }],
        statScaling: { ...defaultStats(), Strength: 1 },
      }),
      duration: 2,
      creatorStats: { ...defaultStats(), Strength: 10 },
      targetStats: defaultStats(),
    });
    const combatant = buildCombatant({ hp: 5 });
    combatApplyStatusEffectToTarget(
      combat,
      combatant,
      buildTicking('poison', 'TakeDamage'),
    );
    combatApplyStatusEffectToTarget(
      combat,
      combatant,
      buildTicking('regen', 'HealDamage'),
    );

    combatTickCombatantStatusEffects(combat, combatant, 'TurnStart');

    expect(combatant.hp).toBe(0);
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

describe('Flee', () => {
  function buildSkittish(): StatusEffect {
    return {
      ...ensureStatusEffect({
        id: 'skittish' as StatusEffectId,
        name: 'Skittish',
        onUnapply: [
          { type: 'Flee', combatMessage: '{{ combatant.name }} ran' },
        ],
      }),
      duration: 1,
      creatorStats: defaultStats(),
      targetStats: defaultStats(),
    };
  }

  beforeEach(() => combatLogReset());

  it('takes a standing combatant out of the fight as fled when it wears off', () => {
    const combat = buildCombat();
    const combatant = buildCombatant();
    combatApplyStatusEffectToTarget(combat, combatant, buildSkittish());

    combatTickCombatantStatusEffects(combat, combatant, 'TurnStart');
    combatExpireCombatantStatusEffects(combat, combatant);

    expect(combatant).toMatchObject({ hp: 0, fled: true });
    expect(combatLog().some((e) => e.message.includes('ran'))).toBe(true);
  });

  it('leaves a combatant killed before it wore off as a kill, without the flee line', () => {
    const combat = buildCombat();
    const combatant = buildCombatant();
    combatApplyStatusEffectToTarget(combat, combatant, buildSkittish());
    combatant.hp = 0;

    combatTickCombatantStatusEffects(combat, combatant, 'TurnStart');
    combatExpireCombatantStatusEffects(combat, combatant);

    expect(combatant.fled).toBeUndefined();
    expect(combatLog().some((e) => e.message.includes('ran'))).toBe(false);
  });
});
