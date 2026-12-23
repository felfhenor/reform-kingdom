import { combatantQueueDelayedSkill } from '@helpers/combat/combat-skill-delay';
import {
  combatAvailableSkillsForCombatant,
  combatGetPossibleCombatantTargetsForSkill,
  combatGetTargetsForTechnique,
  combatGetTargetsFromListBasedOnType,
  combatGetTargetsFromPriorityList,
  combatSkillHasValidTargetsForMode,
} from '@helpers/combat/combat-targetting';
import { ensureEquipmentSkillTechnique } from '@helpers/content/ensure-skill';
import { defaultCombatStats } from '@helpers/defaults';
import { rngRunReset } from '@helpers/rng-run';
import type {
  CharacterId,
  CombatTargetModeContext,
  EquipmentSkillContentTechnique,
  EquipmentSkillId,
  JobId,
  StatusEffectId,
} from '@interfaces';
import { range, sortBy, uniq } from 'es-toolkit/compat';
import { describe, expect, it } from 'vitest';

import {
  buildCombat,
  buildEquipmentSkill,
  buildStatusEffect,
  buildTestCombatant,
} from '@/testing/builders';
import { seedGamestate } from '@/testing/gamestate';

function buildTechnique(
  overrides: Partial<EquipmentSkillContentTechnique> = {},
): EquipmentSkillContentTechnique {
  return ensureEquipmentSkillTechnique({
    targetType: 'Allies',
    targetBehaviors: [{ behavior: 'Always' }],
    ...overrides,
  });
}

describe('combatAvailableSkillsForCombatant', () => {
  const combat = buildCombat();

  it('excludes skills whose epCost exceeds the combatant current ep', () => {
    const affordable = buildEquipmentSkill({
      id: 'cheap' as EquipmentSkillId,
      epCost: 5,
    });
    const tooExpensive = buildEquipmentSkill({
      id: 'expensive' as EquipmentSkillId,
      epCost: 15,
    });

    const combatant = buildTestCombatant({
      ep: 10,
      skillRefs: [affordable, tooExpensive],
    });

    const available = combatAvailableSkillsForCombatant(combat, combatant);

    expect(available.map((s) => s.id)).toEqual(['cheap']);
  });

  it('includes a skill whose epCost exactly matches the combatant current ep', () => {
    const skill = buildEquipmentSkill({ epCost: 10 });
    const combatant = buildTestCombatant({ ep: 10, skillRefs: [skill] });

    expect(combatAvailableSkillsForCombatant(combat, combatant)).toEqual([
      skill,
    ]);
  });

  it.each([
    [
      'excludes a skill made unaffordable by an EP cost increase',
      {
        skill: buildEquipmentSkill({ epCost: 10 }),
        combatant: {
          ep: 10,
          combatStats: { ...defaultCombatStats(), epCostIncreasePercent: 50 },
        },
      },
    ],
    [
      'still excludes skills that are out of uses even if ep is available',
      {
        skill: buildEquipmentSkill({
          id: 'limited' as EquipmentSkillId,
          epCost: 0,
          usesPerCombat: 1,
        }),
        combatant: {
          ep: 10,
          skillUses: { ['limited' as EquipmentSkillId]: 1 },
        },
      },
    ],
    [
      'excludes a skill on cooldown',
      {
        skill: buildEquipmentSkill({ id: 'burst' as EquipmentSkillId }),
        combatant: { skillCooldowns: { ['burst' as EquipmentSkillId]: 1 } },
      },
    ],
  ])('%s', (_title, { skill, combatant }) => {
    expect(
      combatAvailableSkillsForCombatant(
        combat,
        buildTestCombatant({ skillRefs: [skill], ...combatant }),
      ),
    ).toEqual([]);
  });

  it('excludes a skill whose element costs exceed the pool', () => {
    const skill = buildEquipmentSkill({
      elementCosts: { Fire: 2, Water: 0, Earth: 0, Air: 0 },
    });
    const combatant = buildTestCombatant({ skillRefs: [skill] });

    const short = buildCombat({
      elements: { Fire: 1, Water: 2, Earth: 2, Air: 2 },
    });
    const full = buildCombat({
      elements: { Fire: 2, Water: 0, Earth: 0, Air: 0 },
    });

    expect(combatAvailableSkillsForCombatant(short, combatant)).toEqual([]);
    expect(combatAvailableSkillsForCombatant(full, combatant)).toEqual([skill]);
  });

  it('excludes a skill that is still charging', () => {
    const skill = buildEquipmentSkill({ delay: 2 });
    const combatant = buildTestCombatant({ skillRefs: [skill] });
    combatantQueueDelayedSkill(combatant, skill);

    expect(combatAvailableSkillsForCombatant(combat, combatant)).toEqual([]);
  });
});

describe('combatGetTargetsFromListBasedOnType negative agro', () => {
  const monster = buildTestCombatant({ id: 'monster', isEnemy: true });
  const context: CombatTargetModeContext = { combatant: monster };
  const hidden = (hp = 1) =>
    buildTestCombatant({
      id: 'hidden',
      hp,
      combatStats: { ...defaultCombatStats(), agroValue: -100 },
    });

  // Hidden HP sits on the side the mode would otherwise prefer.
  it.each([
    ['Random', 1],
    ['Weakest', 1],
    ['Strongest', 100],
  ] as const)(
    '%s picks a hidden foe only after every other foe',
    (mode, hiddenHp) => {
      const vanished = hidden(hiddenHp);
      const visible = buildTestCombatant({ id: 'visible', hp: 50 });

      expect(
        combatGetTargetsFromListBasedOnType(
          [vanished, visible],
          mode,
          1,
          context,
        ),
      ).toEqual([visible]);
      expect(
        combatGetTargetsFromListBasedOnType(
          [vanished, visible],
          mode,
          2,
          context,
        ),
      ).toEqual([visible, vanished]);
    },
  );

  it('orders taunters, then visible foes, then hidden ones', () => {
    const vanished = hidden();
    const visible = buildTestCombatant({ id: 'visible', hp: 50 });
    const taunter = buildTestCombatant({
      id: 'taunter',
      combatStats: { ...defaultCombatStats(), agroValue: 10 },
    });

    expect(
      combatGetTargetsFromListBasedOnType(
        [vanished, visible, taunter],
        'Weakest',
        3,
        context,
      ),
    ).toEqual([taunter, visible, vanished]);
  });

  it('skips a priority entry that only found hidden foes', () => {
    const vanishedHealer = buildTestCombatant({
      id: 'hidden-healer',
      jobId: 'healer' as JobId,
      combatStats: { ...defaultCombatStats(), agroValue: -100 },
    });
    const visible = buildTestCombatant({ id: 'visible' });
    const priority = [
      { type: 'Random', jobId: 'healer' as JobId },
      { type: 'Random' },
    ] as const;

    expect(
      combatGetTargetsFromPriorityList(
        [vanishedHealer, visible],
        [...priority],
        1,
        context,
      ),
    ).toEqual([visible]);
    expect(
      combatGetTargetsFromPriorityList(
        [vanishedHealer],
        [...priority],
        1,
        context,
      ),
    ).toEqual([vanishedHealer]);
  });

  it('MatchingEnemies puts a hidden match after visible ones', () => {
    const vanished = hidden();
    const visible = buildTestCombatant({ id: 'visible', hp: 50 });

    expect(
      combatGetTargetsFromListBasedOnType(
        [vanished, visible],
        'MatchingEnemies',
        1,
        {
          combatant: monster,
          matchingCombatants: [vanished, visible],
        },
      ),
    ).toEqual([visible]);
  });

  it('does not hide a combatant from its own side', () => {
    const vanished = hidden();
    const ally = buildTestCombatant({ id: 'ally', hp: 50 });

    expect(
      combatGetTargetsFromListBasedOnType([vanished, ally], 'Weakest', 1, {
        combatant: ally,
      }),
    ).toEqual([vanished]);
  });
});

describe('combatGetTargetsFromListBasedOnType', () => {
  const monsterContext: CombatTargetModeContext = {
    combatant: buildTestCombatant({ id: 'monster', isEnemy: true }),
  };

  it('Self returns only the caster from the given list, or nothing when absent', () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const ally = buildTestCombatant({ id: 'ally' });
    const context: CombatTargetModeContext = { combatant: caster };

    expect(
      combatGetTargetsFromListBasedOnType([caster, ally], 'Self', 1, context),
    ).toEqual([caster]);
    expect(
      combatGetTargetsFromListBasedOnType([ally], 'Self', 1, context),
    ).toEqual([]);
  });

  it('SpecificHero returns only the combatant matching the target character id, or nothing when absent', () => {
    const target = buildTestCombatant({ id: 'target-hero' });
    const other = buildTestCombatant({ id: 'other-hero' });
    const context: CombatTargetModeContext = {
      combatant: other,
      targetCharacterId: 'target-hero' as CharacterId,
    };

    expect(
      combatGetTargetsFromListBasedOnType(
        [target, other],
        'SpecificHero',
        1,
        context,
      ),
    ).toEqual([target]);
    expect(
      combatGetTargetsFromListBasedOnType([other], 'SpecificHero', 1, context),
    ).toEqual([]);
  });

  it('MatchingAllies excludes matches no longer present in the base target pool', () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const critical = buildTestCombatant({ id: 'critical', hp: 5 });
    const noLongerValid = buildTestCombatant({ id: 'no-longer-valid', hp: 1 });

    const context: CombatTargetModeContext = {
      combatant: caster,
      matchingCombatants: [noLongerValid, critical],
    };

    expect(
      combatGetTargetsFromListBasedOnType(
        [critical],
        'MatchingAllies',
        5,
        context,
      ),
    ).toEqual([critical]);
  });

  it('Matching modes keep the matched order when there are more matches than targets', () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const lowest = buildTestCombatant({ id: 'lowest', hp: 5 });
    const low = buildTestCombatant({ id: 'low', hp: 20 });
    const context = { combatant: caster, matchingCombatants: [lowest, low] };

    expect(
      combatGetTargetsFromListBasedOnType(
        [low, lowest],
        'MatchingAllies',
        1,
        context,
      ),
    ).toEqual([lowest]);
    expect(
      combatGetTargetsFromListBasedOnType(
        [low, lowest],
        'MatchingEnemies',
        1,
        context,
      ),
    ).toEqual([lowest]);
  });

  it('MatchingEnemies still hits a taunting enemy first, even one outside the matches', () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const lowEnemy = buildTestCombatant({ id: 'low', isEnemy: true, hp: 5 });
    const taunter = buildTestCombatant({
      id: 'taunter',
      isEnemy: true,
      hp: 100,
      combatStats: { ...defaultCombatStats(), agroValue: 10 },
    });

    expect(
      combatGetTargetsFromListBasedOnType(
        [lowEnemy, taunter],
        'MatchingEnemies',
        1,
        { combatant: caster, matchingCombatants: [lowEnemy] },
      ),
    ).toEqual([taunter]);
  });

  it('MatchingAllies ignores agro so heals stay on the matched allies', () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const wounded = buildTestCombatant({ id: 'wounded', hp: 5 });
    const tank = buildTestCombatant({
      id: 'tank',
      hp: 100,
      combatStats: { ...defaultCombatStats(), agroValue: 10 },
    });

    expect(
      combatGetTargetsFromListBasedOnType(
        [wounded, tank],
        'MatchingAllies',
        1,
        { combatant: caster, matchingCombatants: [wounded] },
      ),
    ).toEqual([wounded]);
  });

  it("always includes an agro'd combatant in a partial AoE selection, even if hp ordering would exclude them", () => {
    const agroed = buildTestCombatant({
      id: 'agroed',
      hp: 100,
      combatStats: { ...defaultCombatStats(), agroValue: 10 },
    });
    const weakest = buildTestCombatant({ id: 'weakest', hp: 1 });
    const other = buildTestCombatant({ id: 'other', hp: 5 });

    const result = combatGetTargetsFromListBasedOnType(
      [agroed, weakest, other],
      'Weakest',
      2,
      monsterContext,
    );

    expect(sortBy(result, (c) => c.id)).toEqual([agroed, weakest]);
  });

  it('picks the highest-agro combatant as the sole target for a single-target skill, ignoring hp ordering', () => {
    const lowAgro = buildTestCombatant({
      id: 'low-agro',
      hp: 1,
      combatStats: { ...defaultCombatStats(), agroValue: 10 },
    });
    const highAgro = buildTestCombatant({
      id: 'high-agro',
      hp: 100,
      combatStats: { ...defaultCombatStats(), agroValue: 50 },
    });
    const noAgro = buildTestCombatant({ id: 'no-agro', hp: 1 });

    const result = combatGetTargetsFromListBasedOnType(
      [lowAgro, highAgro, noAgro],
      'Weakest',
      1,
      monsterContext,
    );

    expect(result).toEqual([highAgro]);
  });

  it.each(['Weakest', 'Strongest'] as const)(
    '%s ignores agro and hiding on the caster side',
    (mode) => {
      const caster = buildTestCombatant({ id: 'caster', hp: 50 });
      const tank = buildTestCombatant({
        id: 'tank',
        hp: mode === 'Weakest' ? 100 : 1,
        combatStats: { ...defaultCombatStats(), agroValue: 10 },
      });
      const sneak = buildTestCombatant({
        id: 'sneak',
        hp: mode === 'Weakest' ? 1 : 100,
        combatStats: { ...defaultCombatStats(), agroValue: -100 },
      });

      const result = combatGetTargetsFromListBasedOnType(
        [tank, sneak],
        mode,
        1,
        { combatant: caster },
      );

      expect(result).toEqual([sneak]);
    },
  );
});

describe('combatGetTargetsFromListBasedOnType Random', () => {
  const context: CombatTargetModeContext = {
    combatant: buildTestCombatant({ id: 'monster', isEnemy: true }),
  };
  const heroes = range(8).map((i) => buildTestCombatant({ id: `hero-${i}` }));
  const taunters = [20, 10].map((agroValue) =>
    buildTestCombatant({
      id: `taunter-${agroValue}`,
      combatStats: { ...defaultCombatStats(), agroValue },
    }),
  );

  function picksForSeed(seed: string): string[] {
    seedGamestate((state) => {
      state.meta.seed = seed;
    });
    rngRunReset();

    return range(5).map(() =>
      combatGetTargetsFromListBasedOnType(heroes, 'Random', 3, context)
        .map((c) => c.id)
        .join(),
    );
  }

  it('repeats its picks for the same run seed', () => {
    expect(picksForSeed('SEED')).toEqual(picksForSeed('SEED'));
  });

  it('varies its picks within a run and between run seeds', () => {
    const picks = picksForSeed('SEED');

    expect(uniq(picks).length).toBeGreaterThan(1);
    expect(picksForSeed('OTHER')).not.toEqual(picks);
  });

  it('keeps list order when it takes everyone', () => {
    expect(
      combatGetTargetsFromListBasedOnType(heroes, 'Random', 8, context),
    ).toEqual(heroes);
  });

  it.each([
    ['takes only the top taunter with fewer slots than taunters', 1],
    ['takes only taunters when they fill every slot', 2],
  ])('%s', (_title, select) => {
    expect(
      combatGetTargetsFromListBasedOnType(
        [...heroes, ...taunters],
        'Random',
        select,
        context,
      ),
    ).toEqual(taunters.slice(0, select));
  });

  it('fills the slots left after taunters from everyone else', () => {
    const targets = combatGetTargetsFromListBasedOnType(
      [...heroes, ...taunters],
      'Random',
      4,
      context,
    );

    expect(targets.slice(0, 2)).toEqual(taunters);
    expect(uniq(targets)).toHaveLength(4);
  });
});

describe('combatGetTargetsFromPriorityList', () => {
  it('returns targets from the first entry that resolves a non-empty result', () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const healer = buildTestCombatant({
      id: 'healer',
      jobId: 'healer' as JobId,
    });
    const warrior = buildTestCombatant({
      id: 'warrior',
      jobId: 'warrior' as JobId,
    });
    const context: CombatTargetModeContext = { combatant: caster };

    const result = combatGetTargetsFromPriorityList(
      [warrior, healer],
      [{ type: 'Random', jobId: 'healer' as JobId }, { type: 'Random' }],
      1,
      context,
    );

    expect(result).toEqual([healer]);
  });

  it("narrows to jobId before applying the entry's mode, e.g. the weakest combatant of that job rather than the weakest overall", () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const frailHealer = buildTestCombatant({
      id: 'frail-healer',
      hp: 5,
      jobId: 'healer' as JobId,
    });
    const sturdyHealer = buildTestCombatant({
      id: 'sturdy-healer',
      hp: 50,
      jobId: 'healer' as JobId,
    });
    const frailWarrior = buildTestCombatant({
      id: 'frail-warrior',
      hp: 1,
      jobId: 'warrior' as JobId,
    });
    const context: CombatTargetModeContext = { combatant: caster };

    const result = combatGetTargetsFromPriorityList(
      [frailWarrior, sturdyHealer, frailHealer],
      [{ type: 'Weakest', jobId: 'healer' as JobId }],
      1,
      context,
    );

    expect(result).toEqual([frailHealer]);
  });

  it('falls through to the next entry when the first resolves no targets', () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const warrior = buildTestCombatant({
      id: 'warrior',
      jobId: 'warrior' as JobId,
    });
    const context: CombatTargetModeContext = { combatant: caster };

    const result = combatGetTargetsFromPriorityList(
      [warrior],
      [{ type: 'Random', jobId: 'healer' as JobId }, { type: 'Random' }],
      1,
      context,
    );

    expect(result).toEqual([warrior]);
  });
});

describe('combatGetTargetsForTechnique', () => {
  const caster = buildTestCombatant({ id: 'caster' });
  const context: CombatTargetModeContext = { combatant: caster };
  const preferHeroes = buildTechnique({
    targetBehaviors: [{ behavior: 'PreferHeroes' }],
  });

  it('fills slots with heroes before a weaker summon', () => {
    const hero = buildTestCombatant({ id: 'hero', hp: 50 });
    const summon = buildTestCombatant({ id: 'summon', hp: 1 });
    const combat = buildCombat({ heroes: [caster, hero], helpers: [summon] });

    const result = combatGetTargetsForTechnique(
      combat,
      [caster, hero, summon],
      preferHeroes,
      [{ type: 'Weakest' }],
      2,
      context,
    );

    expect(sortBy(result, 'id')).toEqual([caster, hero]);
  });

  it('gives slots heroes cannot fill to summons', () => {
    const summon = buildTestCombatant({ id: 'summon' });
    const combat = buildCombat({ heroes: [caster], helpers: [summon] });

    const result = combatGetTargetsForTechnique(
      combat,
      [caster, summon],
      preferHeroes,
      [{ type: 'Random' }],
      4,
      context,
    );

    expect(result).toEqual([caster, summon]);
  });

  it('does not hand a summon the slots of heroes an earlier entry skipped', () => {
    const healer = buildTestCombatant({
      id: 'healer',
      jobId: 'healer' as JobId,
    });
    const summon = buildTestCombatant({ id: 'summon' });
    const combat = buildCombat({ heroes: [caster, healer], helpers: [summon] });

    const result = combatGetTargetsForTechnique(
      combat,
      [caster, healer, summon],
      preferHeroes,
      [{ type: 'Random', jobId: 'healer' as JobId }, { type: 'Random' }],
      4,
      context,
    );

    expect(result).toEqual([healer]);
  });

  it('picks normally without PreferHeroes', () => {
    const summon = buildTestCombatant({ id: 'summon', hp: 1 });
    const combat = buildCombat({ heroes: [caster], helpers: [summon] });

    const result = combatGetTargetsForTechnique(
      combat,
      [caster, summon],
      buildTechnique(),
      [{ type: 'Weakest' }],
      1,
      context,
    );

    expect(result).toEqual([summon]);
  });
});

describe('combatGetPossibleCombatantTargetsForSkill', () => {
  it('ignores echoed hits, so an active Taunt stays spent', () => {
    const taunting = 'Taunting' as StatusEffectId;
    const caster = buildTestCombatant({
      id: 'caster',
      statusEffects: [buildStatusEffect({ id: taunting, duration: 2 })],
    });
    const enemy = buildTestCombatant({ id: 'enemy', isEnemy: true });
    const combat = buildCombat({ heroes: [caster], guardians: [enemy] });
    // Built first: content validation would strip echoOf off the hit.
    const skill = {
      ...buildEquipmentSkill(),
      techniques: [
        buildTechnique({
          targetType: 'Self',
          targetBehaviors: [
            { behavior: 'IfNotStatusEffect', statusEffectId: taunting },
          ],
        }),
        {
          ...buildTechnique({ targetType: 'Enemies' }),
          echoOf: 'scream' as EquipmentSkillId,
        },
      ],
    };

    expect(
      combatGetPossibleCombatantTargetsForSkill(combat, caster, skill),
    ).toEqual([]);
    expect(
      combatGetPossibleCombatantTargetsForSkill(combat, caster, {
        ...skill,
        techniques: [buildTechnique({ targetType: 'Enemies' })],
      }).map((target) => target.id),
    ).toEqual(['enemy']);
  });
});

describe('combatSkillHasValidTargetsForMode', () => {
  it('treats a town-guardian helper as an ally, alongside heroes', () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const helper = buildTestCombatant({ id: 'helper-1', hp: 5 });
    const combat = buildCombat({ heroes: [caster], helpers: [helper] });
    const skill = buildEquipmentSkill({
      techniques: [buildTechnique({ targetType: 'Allies' })],
    });
    const context: CombatTargetModeContext = { combatant: caster };

    expect(
      combatSkillHasValidTargetsForMode(combat, caster, skill, 'SpecificHero', {
        ...context,
        targetCharacterId: helper.id as CharacterId,
      }),
    ).toBe(true);
  });

  it('treats an effect in its final turn as absent, so a self-buff can be refreshed', () => {
    const caster = buildTestCombatant({
      id: 'caster',
      statusEffects: [
        buildStatusEffect({ id: 'Invigorated' as StatusEffectId, duration: 0 }),
      ],
    });
    const combat = buildCombat({ heroes: [caster] });
    const skill = buildEquipmentSkill({
      techniques: [
        buildTechnique({
          targetType: 'Allies',
          targetBehaviors: [
            {
              behavior: 'IfNotStatusEffect',
              statusEffectId: 'Invigorated' as StatusEffectId,
            },
          ],
        }),
      ],
    });
    const context: CombatTargetModeContext = { combatant: caster };

    expect(
      combatSkillHasValidTargetsForMode(combat, caster, skill, 'Self', context),
    ).toBe(true);
  });

  // Mirrors "target self with Fortify, skip if already buffed" via IfNotStatusEffect.
  it('is false when the caster has been filtered out of every technique pool', () => {
    const caster = buildTestCombatant({
      id: 'caster',
      statusEffects: [
        buildStatusEffect({ id: 'Invigorated' as StatusEffectId, duration: 2 }),
      ],
    });
    const combat = buildCombat({ heroes: [caster] });
    const skill = buildEquipmentSkill({
      techniques: [
        buildTechnique({
          targetType: 'Allies',
          targetBehaviors: [
            {
              behavior: 'IfNotStatusEffect',
              statusEffectId: 'Invigorated' as StatusEffectId,
            },
          ],
        }),
      ],
    });
    const context: CombatTargetModeContext = { combatant: caster };

    expect(
      combatSkillHasValidTargetsForMode(combat, caster, skill, 'Self', context),
    ).toBe(false);
  });

  it('IfNoSideStatusEffect skips every target while a living ally on their side has the effect', () => {
    const doom = 'Doom' as StatusEffectId;
    const caster = buildTestCombatant({ id: 'caster', isEnemy: true });
    const doomed = buildTestCombatant({
      id: 'doomed',
      statusEffects: [buildStatusEffect({ id: doom, duration: 2 })],
    });
    const other = buildTestCombatant({ id: 'other' });
    const combat = buildCombat({
      heroes: [doomed, other],
      guardians: [caster],
    });
    const skill = buildEquipmentSkill({
      techniques: [
        buildTechnique({
          targetType: 'Enemies',
          targetBehaviors: [
            { behavior: 'IfNoSideStatusEffect', statusEffectId: doom },
          ],
        }),
      ],
    });
    const targets = () =>
      combatGetPossibleCombatantTargetsForSkill(combat, caster, skill).map(
        (target) => target.id,
      );

    expect(targets()).toEqual([]);

    doomed.hp = 0;
    expect(targets()).toContain('other');
  });

  it('IfNoSummon filters out a caster whose summon is still alive', () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const summon = buildTestCombatant({ id: 'summon', summonerId: 'caster' });
    const combat = buildCombat({ heroes: [caster], helpers: [summon] });
    const skill = buildEquipmentSkill({
      techniques: [
        buildTechnique({
          targetType: 'Self',
          targetBehaviors: [{ behavior: 'IfNoSummon' }],
        }),
      ],
    });
    const context: CombatTargetModeContext = { combatant: caster };
    const hasTarget = () =>
      combatSkillHasValidTargetsForMode(combat, caster, skill, 'Self', context);

    expect(hasTarget()).toBe(false);

    summon.hp = 0;
    expect(hasTarget()).toBe(true);
  });

  it('IfNoShield filters out a caster that still has a shield', () => {
    const caster = buildTestCombatant({ id: 'caster', shield: 10 });
    const combat = buildCombat({ heroes: [caster] });
    const skill = buildEquipmentSkill({
      techniques: [
        buildTechnique({
          targetType: 'Self',
          targetBehaviors: [{ behavior: 'IfNoShield' }],
        }),
      ],
    });
    const context: CombatTargetModeContext = { combatant: caster };
    const hasTarget = () =>
      combatSkillHasValidTargetsForMode(combat, caster, skill, 'Self', context);

    expect(hasTarget()).toBe(false);

    caster.shield = 0;
    expect(hasTarget()).toBe(true);
  });

  it('is false when the only candidate is dead and the technique needs a living target', () => {
    const caster = buildTestCombatant({ id: 'caster', hp: 0 });
    const combat = buildCombat({ heroes: [caster] });
    const skill = buildEquipmentSkill({
      techniques: [
        buildTechnique({ targetBehaviors: [{ behavior: 'NotZeroHealth' }] }),
      ],
    });
    const context: CombatTargetModeContext = { combatant: caster };

    expect(
      combatSkillHasValidTargetsForMode(combat, caster, skill, 'Self', context),
    ).toBe(false);
  });

  it.each([
    ['NotMaxEnergy', 100, false],
    ['NotMaxEnergy', 99, true],
    ['ZeroEnergy', 0, true],
    ['ZeroEnergy', 1, false],
    ['NotZeroEnergy', 1, true],
    ['NotZeroEnergy', 0, false],
  ] as const)('%s with %i EP is valid: %s', (behavior, ep, expected) => {
    const caster = buildTestCombatant({ id: 'caster', ep });
    const combat = buildCombat({ heroes: [caster] });
    const skill = buildEquipmentSkill({
      techniques: [buildTechnique({ targetBehaviors: [{ behavior }] })],
    });
    const context: CombatTargetModeContext = { combatant: caster };

    expect(
      combatSkillHasValidTargetsForMode(combat, caster, skill, 'Self', context),
    ).toBe(expected);
  });

  it('ignores confusion, which is handled at cast time instead', () => {
    const caster = buildTestCombatant({
      id: 'caster',
      combatStats: {
        ...defaultCombatStats(),
        agroValue: 0,
        redirectionChance: 100,
      },
    });
    const lowEnemy = buildTestCombatant({ id: 'low', isEnemy: true, hp: 5 });
    const combat = buildCombat({ heroes: [caster], guardians: [lowEnemy] });
    const skill = buildEquipmentSkill({
      techniques: [buildTechnique({ targetType: 'Enemies' })],
    });

    expect(
      combatSkillHasValidTargetsForMode(
        combat,
        caster,
        skill,
        'MatchingEnemies',
        { combatant: caster, matchingCombatants: [lowEnemy] },
      ),
    ).toBe(true);
  });

  it('MatchingEnemies with an ally-only skill is false even when an ally is taunting', () => {
    const caster = buildTestCombatant({ id: 'caster' });
    const taunter = buildTestCombatant({
      id: 'taunter',
      hp: 50,
      combatStats: { ...defaultCombatStats(), agroValue: 10 },
    });
    const lowEnemy = buildTestCombatant({ id: 'low', isEnemy: true, hp: 5 });
    const combat = buildCombat({
      heroes: [caster, taunter],
      guardians: [lowEnemy],
    });
    const skill = buildEquipmentSkill({
      techniques: [buildTechnique({ targetType: 'Allies' })],
    });

    expect(
      combatSkillHasValidTargetsForMode(
        combat,
        caster,
        skill,
        'MatchingEnemies',
        { combatant: caster, matchingCombatants: [lowEnemy] },
      ),
    ).toBe(false);
  });
});
