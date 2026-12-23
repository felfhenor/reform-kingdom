// @vitest-environment jsdom
import {
  COMBATANT_STATUS_MARK,
  combatantMessageToken,
  combatLog,
  combatLogReset,
} from '@helpers/combat/combat-log';
import type * as RngHelper from '@helpers/rng';
import type {
  Combatant,
  EquipmentSkill,
  EquipmentSkillContentTechnique,
  MonsterId,
  StatusEffectContent,
  StatusEffectId,
} from '@interfaces';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/rng', async (importOriginal) => {
  const actual = await importOriginal<typeof RngHelper>();
  return {
    ...actual,
    rngSucceedsChance: vi.fn().mockReturnValue(false),
    // 1 => mitigation roll always lands at the full ceiling, reproducing
    // the old flat-subtraction numbers for the pre-existing defense tests.
    rngUniform: vi.fn().mockReturnValue(1),
  };
});

import { combatApplySkillToTarget } from '@helpers/combat/combat-damage';
import { combatantDamageEvents } from '@helpers/combat/combat-damage-events';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { ensureEquipmentSkillTechnique } from '@helpers/content/ensure-skill';
import { ensureStatusEffect } from '@helpers/content/ensure-statuseffect';
import {
  defaultAffinities,
  defaultCombatStats,
  defaultResistances,
  defaultStats,
  defaultTagResistances,
} from '@helpers/defaults';
import { rngSucceedsChance, rngUniform } from '@helpers/rng';

import {
  buildCombat,
  buildEquipmentSkill,
  buildTestCombatant,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';

// Fixed id/name/hp and zeroed stats so damage math in each test starts from a clean slate.
function buildCombatant(overrides: Partial<Combatant> = {}): Combatant {
  return buildTestCombatant({ name: 'Combatant', ...overrides });
}

function buildSkill(overrides: Partial<EquipmentSkill> = {}): EquipmentSkill {
  return buildEquipmentSkill({
    name: 'Test Skill',
    family: 'Test Skill',
    ...overrides,
  });
}

function buildTechnique(
  overrides: Partial<EquipmentSkillContentTechnique> = {},
): EquipmentSkillContentTechnique {
  return ensureEquipmentSkillTechnique({
    attributes: ['DamagesTarget'],
    combatMessage: '',
    ...overrides,
  });
}

beforeEach(() => {
  vi.mocked(rngSucceedsChance).mockClear().mockReturnValue(false);
  vi.mocked(rngUniform).mockClear().mockReturnValue(1);
});

describe('combatApplySkillToTarget healing', () => {
  it("reduces a heal by the target's healingIgnorePercent, treated as a 0-100 percent (not a raw fraction)", () => {
    const attacker = buildCombatant({
      totalStats: { ...defaultStats(), Health: 100, Strength: 100 },
    });
    const target = buildCombatant({
      hp: 0,
      totalStats: { ...defaultStats(), Health: 10000 },
      combatStats: { ...defaultCombatStats(), healingIgnorePercent: 20 },
    });
    const skill = buildSkill();
    const technique = buildTechnique({
      damageScaling: { ...defaultStats(), Strength: 1 },
      attributes: ['HealsTarget', 'NeverMisses', 'BypassDefense'],
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      skill,
      technique,
    );

    // baseDamage = Strength(100) * 1 = 100, reduced by 20% -> heals for 80.
    expect(target.hp).toBe(80);
  });

  it('heals nothing once healingIgnorePercent passes 100', () => {
    const attacker = buildCombatant({
      totalStats: { ...defaultStats(), Health: 100, Strength: 100 },
    });
    const target = buildCombatant({
      hp: 10,
      totalStats: { ...defaultStats(), Health: 10000 },
      combatStats: { ...defaultCombatStats(), healingIgnorePercent: 150 },
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill(),
      buildTechnique({
        damageScaling: { ...defaultStats(), Strength: 1 },
        attributes: ['HealsTarget', 'NeverMisses', 'BypassDefense'],
      }),
    );

    expect(target.hp).toBe(10);
  });
});

describe('combatApplySkillToTarget bulwark', () => {
  it('moves the curse share of a hit onto the bearer', () => {
    const attacker = buildCombatant({
      isEnemy: true,
      totalStats: { ...defaultStats(), Health: 100, Strength: 40 },
    });
    const health = { ...defaultStats(), Health: 100 };
    const target = buildCombatant({ id: 't', hp: 100, totalStats: health });
    const bearer = buildCombatant({
      id: 'b',
      hp: 100,
      totalStats: health,
      curses: { Bulwark: 25 },
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [target, bearer], guardians: [attacker] }),
      attacker,
      target,
      buildSkill(),
      buildTechnique({
        damageScaling: { ...defaultStats(), Strength: 1 },
        attributes: ['DamagesTarget', 'NeverMisses', 'BypassDefense'],
      }),
    );

    expect([target.hp, bearer.hp]).toEqual([70, 90]);
  });
});

describe('combatApplySkillToTarget energy restore', () => {
  function restore(ep: number): Combatant {
    combatantDamageEvents.set([]);
    const caster = buildCombatant({
      hp: 50,
      ep,
      totalStats: {
        ...defaultStats(),
        Health: 100,
        Energy: 100,
        Intelligence: 30,
      },
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [caster] }),
      caster,
      caster,
      buildSkill(),
      buildTechnique({
        damageScaling: { ...defaultStats(), Intelligence: 1 },
        attributes: ['BypassDefense', 'NeverMisses', 'RestoresTargetEnergy'],
      }),
    );

    return caster;
  }

  it('restores EP without touching HP and emits only an energy event', () => {
    const caster = restore(10);

    expect(caster.ep).toBe(40);
    expect(caster.hp).toBe(50);
    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: caster.id, amount: 30, variant: 'energy' },
    ]);
  });

  it('caps the restore at missing EP', () => {
    const caster = restore(90);

    expect(caster.ep).toBe(100);
    expect(combatantDamageEvents()).toMatchObject([{ amount: 10 }]);
  });
});

describe('combatApplySkillToTarget shield', () => {
  function shield(targetShield = 0): Combatant {
    combatantDamageEvents.set([]);
    const caster = buildCombatant({
      totalStats: { ...defaultStats(), Health: 500 },
    });
    const target = buildCombatant({
      hp: 50,
      shield: targetShield,
      totalStats: { ...defaultStats(), Health: 120 },
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [caster, target] }),
      caster,
      target,
      buildSkill(),
      buildTechnique({
        damageScaling: { ...defaultStats(), Health: 1 },
        attributes: ['ShieldsTarget', 'NeverMisses'],
      }),
    );

    return target;
  }

  it("shields for the target's own max HP without touching HP", () => {
    const target = shield();

    expect(target.shield).toBe(120);
    expect(target.hp).toBe(50);
    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: target.id, amount: 120, variant: 'shield' },
    ]);
  });

  it('tops a worn shield back up instead of stacking, reporting only the gain', () => {
    expect(shield(30).shield).toBe(120);
    expect(combatantDamageEvents()).toMatchObject([
      { amount: 90, variant: 'shield' },
    ]);

    expect(shield(200).shield).toBe(200);
    expect(combatantDamageEvents()).toHaveLength(0);
  });
});

describe('combatApplySkillToTarget energy drain', () => {
  function drain(ep: number, rounds = 0, casterLuck = 0): Combatant {
    combatantDamageEvents.set([]);
    const caster = buildCombatant({
      totalStats: { ...defaultStats(), Spirit: 30, Luck: casterLuck },
    });
    const target = buildCombatant({
      hp: 50,
      ep,
      totalStats: { ...defaultStats(), Health: 100, Energy: 100 },
    });

    combatApplySkillToTarget(
      { ...buildCombat({ heroes: [caster] }), rounds },
      caster,
      target,
      buildSkill(),
      buildTechnique({
        damageScaling: { ...defaultStats(), Spirit: 1 },
        attributes: ['BypassDefense', 'NeverMisses', 'DrainsTargetEnergy'],
      }),
    );

    return target;
  }

  it('drains EP without touching HP and emits only an energy event', () => {
    const target = drain(50);

    expect(target.ep).toBe(20);
    expect(target.hp).toBe(50);
    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: target.id, amount: -30, variant: 'energy' },
    ]);
  });

  it('caps the drain at current EP, even with the long-fight damage boost', () => {
    const target = drain(10, 100);

    expect(target.ep).toBe(0);
    expect(combatantDamageEvents()).toMatchObject([{ amount: -10 }]);
  });

  it('never crits, whatever the caster Luck', () => {
    const target = drain(100, 0, 100_000);

    expect(target.ep).toBe(70);
  });
});

describe('combatApplySkillToTarget defense', () => {
  // The other defense stat is 100, so using it would let no damage through.
  it.each([
    [
      'mitigates a purely physical technique using only the target Vitality stat',
      {
        scalingStat: 'Strength',
        defenseStat: 'Vitality',
        otherStat: 'Resistance',
      },
    ],
    [
      'mitigates a purely magical technique using only the target Resistance stat',
      {
        scalingStat: 'Intelligence',
        defenseStat: 'Resistance',
        otherStat: 'Vitality',
      },
    ],
  ] as const)('%s', (_title, { scalingStat, defenseStat, otherStat }) => {
    const attacker = buildCombatant({
      totalStats: { ...defaultStats(), Health: 100, [scalingStat]: 100 },
    });
    const target = buildCombatant({
      hp: 1000,
      totalStats: {
        ...defaultStats(),
        Health: 1000,
        [defenseStat]: 20,
        [otherStat]: 100,
      },
    });
    const technique = buildTechnique({
      damageScaling: { ...defaultStats(), [scalingStat]: 1 },
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill(),
      technique,
    );

    expect(target.hp).toBe(1000 - (100 - 20));
  });

  it('splits mitigation between Resistance and Vitality proportional to the damageScaling weights', () => {
    const attacker = buildCombatant({
      totalStats: {
        ...defaultStats(),
        Health: 100,
        Intelligence: 100,
        Strength: 100,
      },
    });
    const target = buildCombatant({
      hp: 1000,
      totalStats: {
        ...defaultStats(),
        Health: 1000,
        Resistance: 40,
        Vitality: 80,
      },
    });
    const technique = buildTechnique({
      damageScaling: { ...defaultStats(), Intelligence: 0.5, Strength: 1.5 },
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill(),
      technique,
    );

    // Weights sum to 2, so an unnormalized blend would defend 140 instead of 70.
    expect(target.hp).toBe(1000 - (200 - (0.75 * 80 + 0.25 * 40)));
  });
});

describe('combatApplySkillToTarget mitigation roll', () => {
  function buildRollScenario(targetLuck: number) {
    const attacker = buildCombatant({
      totalStats: { ...defaultStats(), Health: 100, Strength: 100 },
    });
    const target = buildCombatant({
      hp: 1000,
      totalStats: {
        ...defaultStats(),
        Health: 1000,
        Luck: targetLuck,
        Vitality: 40,
      },
    });
    const skill = buildSkill();
    const technique = buildTechnique({
      damageScaling: { ...defaultStats(), Strength: 1 },
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      skill,
      technique,
    );

    // baseDamage = Strength(100) * 1 = 100; ceiling = Vitality(40).
    return target.hp;
  }

  it('raises the rolled defense as target Luck increases, for the same roll', () => {
    vi.mocked(rngUniform).mockReturnValue(0.5);

    const hpAtZeroLuck = buildRollScenario(0);
    const hpAtHighLuck = buildRollScenario(50);

    // Same rngUniform draw, but 50 Luck (diceEquivalent 7) skews closer to
    // the ceiling than 0 Luck (diceEquivalent 2) - higher HP remaining.
    expect(hpAtHighLuck).toBeGreaterThan(hpAtZeroLuck);
  });
});

describe('combatApplySkillToTarget critical hit event', () => {
  function applyStrengthHit(): Combatant {
    const attacker = buildCombatant({
      totalStats: { ...buildCombatant().totalStats, Strength: 100 },
    });
    const target = buildCombatant({
      id: 'target-1',
      hp: 1000,
      totalStats: { ...buildCombatant().totalStats, Health: 1000 },
    });
    const technique = buildTechnique({
      damageScaling: {
        ...buildTechnique().damageScaling,
        Strength: 1,
      },
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill(),
      technique,
    );

    return target;
  }

  beforeEach(() => {
    combatantDamageEvents.set([]);
  });

  it('tags the damage event as critical and doubles the damage when the luck roll succeeds', () => {
    vi.mocked(rngSucceedsChance).mockReturnValueOnce(true);

    const target = applyStrengthHit();

    expect(target.hp).toBe(1000 - 200);
    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: 'target-1', amount: -200, variant: 'critical' },
    ]);
  });
});

describe('combatApplySkillToTarget damage reflect', () => {
  function hitReflectingTarget(
    attributes: EquipmentSkillContentTechnique['attributes'],
  ): Combatant {
    const attacker = buildCombatant({
      hp: 1000,
      totalStats: {
        ...buildCombatant().totalStats,
        Health: 1000,
        Strength: 100,
      },
    });
    const target = buildCombatant({
      id: 'target-1',
      hp: 1000,
      totalStats: { ...buildCombatant().totalStats, Health: 1000 },
      combatStats: { ...defaultCombatStats(), damageReflectPercent: 50 },
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill(),
      buildTechnique({
        attributes,
        damageScaling: { ...buildTechnique().damageScaling, Strength: 1 },
      }),
    );

    return attacker;
  }

  it.each([
    [
      'reflects a percent of the damage back at the attacker for a CanBeReflected technique',
      {
        attributes: ['DamagesTarget', 'CanBeReflected'],
        attackerHp: 1000 - 50,
      },
    ],
    [
      'does not reflect a technique without CanBeReflected',
      { attributes: ['DamagesTarget'], attackerHp: 1000 },
    ],
  ] as const)('%s', (_title, { attributes, attackerHp }) => {
    expect(hitReflectingTarget([...attributes]).hp).toBe(attackerHp);
  });

  it("flags the fight once a hero's reflected damage kills an enemy", () => {
    const strike = (monsterHp: number) => {
      const monster = buildCombatant({
        id: 'monster-1',
        isEnemy: true,
        hp: monsterHp,
        totalStats: { ...buildCombatant().totalStats, Strength: 100 },
      });
      const hero = buildCombatant({
        hp: 1000,
        totalStats: { ...buildCombatant().totalStats, Health: 1000 },
        combatStats: { ...defaultCombatStats(), damageReflectPercent: 50 },
      });
      const combat = buildCombat({ heroes: [hero], guardians: [monster] });
      combatApplySkillToTarget(
        combat,
        monster,
        hero,
        buildSkill(),
        buildTechnique({
          attributes: ['DamagesTarget', 'CanBeReflected'],
          damageScaling: { ...buildTechnique().damageScaling, Strength: 1 },
        }),
      );
      return combat.heroRetaliationKill;
    };

    expect(strike(50)).toBe(true);
    expect(strike(51)).toBeUndefined();
  });
});

describe('combatApplySkillToTarget block and dodge events', () => {
  const zeroStats = () => buildCombatant().totalStats;
  const strengthScaling = () => ({
    ...buildTechnique().damageScaling,
    Strength: 1,
  });

  beforeEach(() => {
    combatantDamageEvents.set([]);
  });

  it('emits a block event when defense absorbs the whole hit', () => {
    const attacker = buildCombatant({
      totalStats: { ...zeroStats(), Strength: 30 },
    });
    const target = buildCombatant({
      id: 'target-1',
      hp: 1000,
      totalStats: { ...zeroStats(), Health: 1000, Vitality: 50 },
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill(),
      buildTechnique({ damageScaling: strengthScaling() }),
    );

    expect(target.hp).toBe(1000);
    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: 'target-1', amount: 0, variant: 'block' },
    ]);
  });

  it('does not emit a block event when a technique never had damage to deal', () => {
    const attacker = buildCombatant();
    const target = buildCombatant({ id: 'target-1', hp: 1000 });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill(),
      buildTechnique(),
    );

    expect(combatantDamageEvents()).toHaveLength(0);
  });

  it('emits a miss event on the target when it luck-dodges the technique', () => {
    vi.mocked(rngSucceedsChance).mockReturnValueOnce(true);
    const attacker = buildCombatant({
      totalStats: { ...zeroStats(), Strength: 100 },
    });
    const target = buildCombatant({ id: 'target-1', hp: 1000 });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill(),
      buildTechnique({
        attributes: ['DamagesTarget', 'AllowLuckDodge'],
        damageScaling: strengthScaling(),
      }),
    );

    expect(target.hp).toBe(1000);
    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: 'target-1', amount: 0, variant: 'miss' },
    ]);
  });
});

describe('combatApplySkillToTarget status effect resistance', () => {
  const stunEffect: StatusEffectContent = ensureStatusEffect({
    id: 'stun-effect' as StatusEffectId,
    name: 'Test Stun',
    effectType: 'Debuff',
    tags: ['Stun'],
  });

  beforeEach(() => {
    seedContent([stunEffect]);
  });

  function runWithStunTechnique(target: Combatant): Combatant {
    const attacker = buildCombatant({ id: 'attacker' });
    const skill = buildSkill();
    // damageScaling all zero -> baseDamage is 0, so no crit/dodge roll
    // happens before the status effect block - rngSucceedsChance calls
    // below come only from the resist rolls under test.
    const technique = buildTechnique({
      statusEffects: [
        { statusEffectId: stunEffect.id, chance: 60, duration: 3 },
      ],
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      skill,
      technique,
    );

    return target;
  }

  // Rolls resolve by chance, not call order: 60 is the effect's LUK roll, the Stun resistance is the gear roll.
  it.each([
    [
      'resists via LUK alone, even with no gear resistance',
      { lukLands: false, stunResistance: 0, gearResists: false, applied: 0 },
    ],
    [
      'resists via gear after the LUK roll already succeeded - two independent rolls',
      { lukLands: true, stunResistance: 25, gearResists: true, applied: 0 },
    ],
    [
      'applies the effect when neither roll resists it',
      { lukLands: true, stunResistance: 25, gearResists: false, applied: 1 },
    ],
    [
      "applies the effect when the target has no resistance to the effect's tags",
      { lukLands: true, stunResistance: 0, gearResists: false, applied: 1 },
    ],
  ])('%s', (_title, { lukLands, stunResistance, gearResists, applied }) => {
    const outcomes = new Map([
      [60, lukLands],
      [stunResistance, gearResists],
    ]);
    vi.mocked(rngSucceedsChance).mockImplementation(
      (chance) => outcomes.get(chance) ?? false,
    );

    const target = buildCombatant({
      id: 'target',
      tagResistance: { ...defaultTagResistances(), Stun: stunResistance },
    });
    runWithStunTechnique(target);

    expect(target.statusEffects).toHaveLength(applied);
  });

  it('lands a buff at its own chance, ignoring Luck and gear resistance', () => {
    const buff = ensureStatusEffect({
      id: 'test-buff' as StatusEffectId,
      name: 'Test Buff',
      effectType: 'Buff',
      tags: ['Stun'],
    });
    seedContent([buff]);
    vi.mocked(rngSucceedsChance).mockReturnValueOnce(true);

    const ally = buildCombatant({
      id: 'ally',
      tagResistance: { ...defaultTagResistances(), Stun: 100 },
    });
    ally.totalStats.Luck = 500;
    const caster = buildCombatant({ id: 'caster' });
    combatApplySkillToTarget(
      buildCombat({ heroes: [caster, ally] }),
      caster,
      ally,
      buildSkill(),
      buildTechnique({
        statusEffects: [{ statusEffectId: buff.id, chance: 100, duration: 3 }],
      }),
    );

    expect(ally.statusEffects).toHaveLength(1);
    expect(rngSucceedsChance).toHaveBeenNthCalledWith(
      1,
      100,
      expect.anything(),
    );
  });
});

describe('combatApplySkillToTarget debuff potency', () => {
  const potency = { chance: 5, duration: 1 };
  const stun = ensureStatusEffect({
    id: 'potency-stun' as StatusEffectId,
    effectType: 'Debuff',
  });
  const haste = ensureStatusEffect({
    id: 'potency-haste' as StatusEffectId,
    effectType: 'Buff',
  });

  beforeEach(() => {
    seedContent([stun, haste]);
    vi.mocked(rngSucceedsChance).mockImplementation((chance) => chance === 65);
  });

  function castOn(effect: StatusEffectContent): Combatant {
    const attacker = buildCombatant({ id: 'attacker', debuffPotency: potency });
    const target = buildCombatant({ id: 'target' });
    const technique = buildTechnique({
      statusEffects: [{ statusEffectId: effect.id, chance: 60, duration: 3 }],
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill(),
      technique,
    );

    return target;
  }

  it("adds the caster's potency to a debuff's chance and duration", () => {
    expect(castOn(stun).statusEffects).toEqual([
      expect.objectContaining({ id: stun.id, duration: 4 }),
    ]);
  });

  it('leaves buffs untouched', () => {
    expect(castOn(haste).statusEffects).toHaveLength(0);
    expect(rngSucceedsChance).toHaveBeenCalledWith(60, expect.anything());
  });
});

describe('combatApplySkillToTarget combat message rendering', () => {
  beforeEach(() => {
    combatLogReset();
  });

  it('embeds combatant/target id tokens (not raw names) and reflects post-damage HP', () => {
    const zeroStats = defaultStats();
    const attacker = buildCombatant({
      id: 'attacker',
      name: 'Jala',
      totalStats: { ...zeroStats, Strength: 30 },
    });
    const target = buildCombatant({
      id: 'target',
      name: 'Goblin',
      hp: 100,
      totalStats: { ...zeroStats, Health: 100 },
    });
    const skill = buildSkill();
    const technique = buildTechnique({
      damageScaling: { ...zeroStats, Strength: 1 },
      combatMessage:
        '**{{ combatant.name }}** hits **{{ target.name }}** for {{ damage }} damage {{ targetStatus }}.',
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      skill,
      technique,
    );

    // Proves the id tokens (not raw names) are embedded, that target.hp
    // reflects the just-applied damage rather than a stale pre-damage snapshot,
    // and that each bolded id token got its icon token hoisted in front of it.
    expect(combatLog()[0].message).toBe(
      `@@icon-attacker@@**${combatantMessageToken(attacker)}** hits @@icon-target@@**${combatantMessageToken(target)}** for 30 damage ${COMBATANT_STATUS_MARK}[70&#x2F;100 HP] [10&#x2F;0 EP]${COMBATANT_STATUS_MARK}.`,
    );
  });
});

describe('combatApplySkillToTarget monster type damage bonus', () => {
  const zeroStats = defaultStats();

  it("boosts damage by the attacker's MonsterTypeDamage affix bonus only when it matches one of the target's monster types", () => {
    seedContent([
      ensureMonster({ id: 'demon-1' as MonsterId, types: ['Demon'] }),
      ensureMonster({ id: 'beast-1' as MonsterId, types: ['Beast'] }),
    ]);

    const attacker = buildCombatant({
      totalStats: { ...zeroStats, Strength: 100 },
      monsterTypeDamageBonus: { Demon: 20 },
    });
    const hit = (monsterId: string) => {
      const target = buildCombatant({
        hp: 1000,
        monsterId,
        totalStats: { ...zeroStats, Health: 1000 },
      });
      combatApplySkillToTarget(
        buildCombat({ heroes: [attacker], guardians: [target] }),
        attacker,
        target,
        buildSkill(),
        buildTechnique({
          damageScaling: { ...zeroStats, Strength: 1 },
          attributes: ['DamagesTarget', 'BypassDefense'],
        }),
      );
      return target.hp;
    };

    // baseDamage = Strength(100) * 1 = 100, boosted 20% for the Demon match -> 120.
    expect(hit('demon-1')).toBe(1000 - 120);
    expect(hit('beast-1')).toBe(1000 - 100);
  });
});

describe('combatApplySkillToTarget skill stat bonuses', () => {
  beforeEach(() => {
    vi.mocked(rngUniform).mockReturnValue(1);
  });

  const zeroStats = defaultStats();

  function castFireball(
    attacker: Combatant,
    target: Combatant,
    attributes: EquipmentSkillContentTechnique['attributes'],
  ) {
    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill({ family: 'Fireball' }),
      buildTechnique({
        damageScaling: { ...zeroStats, Intelligence: 1 },
        attributes,
      }),
    );
  }

  it('adds damage from a bonus stat the technique did not scale off', () => {
    const attacker = buildCombatant({
      totalStats: { ...zeroStats, Intelligence: 100, Vitality: 50 },
      skillStatBonuses: [
        { skillFamily: 'Fireball', stat: 'Vitality', value: 2 },
      ],
    });
    const target = buildCombatant({
      hp: 1000,
      totalStats: { ...zeroStats, Health: 1000 },
    });

    castFireball(attacker, target, ['DamagesTarget', 'BypassDefense']);

    // Intelligence(100) * 1 + Vitality(50) * 2 = 200.
    expect(target.hp).toBe(1000 - 200);
  });

  it('keeps mitigating against the base technique, so a physical-stat bonus does not shift a magic skill onto Vitality', () => {
    const attacker = buildCombatant({
      totalStats: { ...zeroStats, Intelligence: 100, Vitality: 100 },
      skillStatBonuses: [
        { skillFamily: 'Fireball', stat: 'Vitality', value: 1 },
      ],
    });
    const target = buildCombatant({
      hp: 1000,
      totalStats: {
        ...zeroStats,
        Health: 1000,
        Resistance: 50,
        Vitality: 1000,
      },
    });

    castFireball(attacker, target, ['DamagesTarget']);

    // baseDamage 200; the technique is Intelligence-only, so defense is Resistance(50), not a Vitality blend.
    expect(target.hp).toBe(1000 - 150);
  });
});

describe('combatApplySkillToTarget elemental damage', () => {
  const zeroStats = defaultStats();

  beforeEach(() => {
    combatLogReset();
  });

  function hit(
    attackerOverrides: Partial<Combatant>,
    targetOverrides: Partial<Combatant>,
    techniqueOverrides: Partial<EquipmentSkillContentTechnique>,
  ): Combatant {
    const attacker = buildCombatant({
      id: 'attacker',
      totalStats: { ...zeroStats, Strength: 100 },
      ...attackerOverrides,
    });
    const target = buildCombatant({
      id: 'target',
      hp: 1000,
      totalStats: { ...zeroStats, Health: 1000 },
      ...targetOverrides,
    });

    combatApplySkillToTarget(
      buildCombat({ heroes: [attacker], guardians: [target] }),
      attacker,
      target,
      buildSkill(),
      buildTechnique({
        damageScaling: { ...zeroStats, Strength: 1 },
        attributes: ['DamagesTarget', 'BypassDefense'],
        combatMessage: '{{ damageText }}',
        ...techniqueOverrides,
      }),
    );

    return target;
  }

  it("reduces a Fire hit by the target's Fire resistance and names the element", () => {
    const target = hit(
      {},
      { resistance: { ...defaultResistances(), Fire: 50 } },
      { elements: ['Fire'] },
    );

    expect(target.hp).toBe(1000 - 50);
    expect(combatLog()[0].message).toBe('50 Fire damage');
  });

  it.each<
    [
      string,
      {
        attacker: Partial<Combatant>;
        target: Partial<Combatant>;
        technique: Partial<EquipmentSkillContentTechnique>;
        hp: number;
      },
    ]
  >([
    [
      'amplifies a hit against a weakness and applies the attacker boon',
      {
        attacker: { affinity: { ...defaultAffinities(), Water: 20 } },
        target: { resistance: { ...defaultResistances(), Water: -50 } },
        technique: { elements: ['Water'] },
        // 100 * 1.2 boon * 1.5 weakness.
        hp: 1000 - 180,
      },
    ],
    [
      'still plinks 1 damage through heavy resistance',
      {
        attacker: { totalStats: { ...zeroStats, Strength: 1 } },
        target: { resistance: { ...defaultResistances(), Fire: 75 } },
        technique: {
          elements: ['Fire'],
          attributes: ['DamagesTarget', 'BypassDefense', 'AllowPlink'],
        },
        hp: 1000 - 1,
      },
    ],
    [
      'leaves heals untouched by elemental boon/resistance',
      {
        attacker: { affinity: { ...defaultAffinities(), Water: 100 } },
        target: { hp: 500, resistance: { ...defaultResistances(), Water: 75 } },
        technique: {
          elements: ['Water'],
          attributes: ['HealsTarget', 'BypassDefense'],
        },
        hp: 600,
      },
    ],
    [
      'reduces a non-elemental hit by Physical resistance',
      {
        attacker: {},
        target: { resistance: { ...defaultResistances(), Physical: 50 } },
        technique: { elements: [] },
        hp: 1000 - 50,
      },
    ],
    [
      'leaves a non-elemental heal untouched by Physical resistance',
      {
        attacker: {},
        target: {
          hp: 500,
          resistance: { ...defaultResistances(), Physical: 75 },
        },
        technique: {
          elements: [],
          attributes: ['HealsTarget', 'BypassDefense'],
        },
        hp: 600,
      },
    ],
  ])('%s', (_title, { attacker, target, technique, hp }) => {
    expect(hit(attacker, target, technique).hp).toBe(hp);
  });

  it('renders damageText for a fully-blocked hit', () => {
    hit(
      {},
      { totalStats: { ...zeroStats, Health: 1000, Vitality: 1000 } },
      { elements: ['Fire'], attributes: ['DamagesTarget'] },
    );

    expect(combatLog()[0].message).toBe('0 Fire damage');
  });
});
