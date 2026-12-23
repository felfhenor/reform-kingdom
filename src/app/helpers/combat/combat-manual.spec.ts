// @vitest-environment jsdom
import { combatantFinishTurn } from '@helpers/combat/combat';
import {
  combatantTakesOrders,
  combatAutomationAllowedAt,
  combatAutomationAllowedAtNode,
  combatIsManual,
  combatIsManualFor,
  combatManualAwaitingOrders,
  combatManualEscaped,
  combatManualNeedsOrders,
  combatManualPick,
  combatRevivePending,
  regionIsSealed,
} from '@helpers/combat/combat-manual';
import { combatantFireDelayedSkills } from '@helpers/combat/combat-skill-use';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureRegion } from '@helpers/content/ensure-region';
import { ensureEquipmentSkillTechnique } from '@helpers/content/ensure-skill';
import { defaultCombatStats, defaultStats } from '@helpers/defaults';
import type {
  Combat,
  CombatOrderClauseId,
  EncounterId,
  EquipmentSkillId,
  RegionId,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import {
  buildCombat,
  buildEquipmentSkill,
  buildTestCombatant,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const REGION_ID = 'region-1' as RegionId;

const BOSS_ID = 'boss' as EncounterId;
const FIELD_ID = 'field' as EncounterId;

function seedForcedManual(): void {
  seed({ manual: false, sealed: true, auto: true });
  seedContent([
    ensureRegion({ id: REGION_ID, name: 'Mire', mapName: 'Mire' }),
    ensureEncounter({ id: BOSS_ID, name: 'Boss', manualCombat: true }),
    ensureEncounter({ id: FIELD_ID, name: 'Field' }),
  ]);
}

function seed(opts: {
  manual: boolean;
  sealed: boolean;
  auto: boolean;
  requireSeal?: boolean;
}): void {
  seedContent([ensureRegion({ id: REGION_ID, name: 'Mire', mapName: 'Mire' })]);
  seedGamestate((state) => {
    state.globalEffectSums.manualCombat = opts.manual;
    state.globalEffectSums.requireSealForDecreeAutomation =
      opts.requireSeal ?? opts.manual;
    state.world.autoMode.enabled = opts.auto;
    state.world.currentLocation.mapName = 'Mire';
    if (opts.sealed) state.runStats.seals[REGION_ID] = 1;
  });
}

describe('combat-manual', () => {
  it('treats a sealed region and a map without one as sealed', () => {
    seed({ manual: true, sealed: true, auto: false });
    expect(regionIsSealed('Mire')).toBe(true);
    expect(regionIsSealed('Nowhere')).toBe(true);
  });

  it('gates Decree automation on the seal flag alone', () => {
    seed({ manual: false, sealed: false, auto: false, requireSeal: true });
    expect(combatAutomationAllowedAt('Mire')).toBe(false);
    seed({ manual: true, sealed: false, auto: false, requireSeal: false });
    expect(combatAutomationAllowedAt('Mire')).toBe(true);
    seed({ manual: false, sealed: true, auto: false, requireSeal: true });
    expect(combatAutomationAllowedAt('Mire')).toBe(true);
  });

  it('is manual unless Auto Mode fights on a sealed map, or anywhere when no seal is required', () => {
    seed({ manual: true, sealed: false, auto: true, requireSeal: false });
    expect(combatIsManual()).toBe(false);
    seed({ manual: true, sealed: true, auto: true });
    expect(combatIsManual()).toBe(false);
    seed({ manual: true, sealed: false, auto: true });
    expect(combatIsManual()).toBe(true);
    seed({ manual: true, sealed: true, auto: false });
    expect(combatIsManual()).toBe(true);
    seed({ manual: false, sealed: false, auto: false });
    expect(combatIsManual()).toBe(false);
  });

  it.each([
    ['fights a forced-manual encounter by hand', BOSS_ID, undefined, true],
    [
      'leaves an ordinary encounter to the global rule',
      FIELD_ID,
      undefined,
      false,
    ],
    [
      'lets a simulated play-out of a forced-manual encounter run itself',
      BOSS_ID,
      { manual: false, quiet: true },
      false,
    ],
  ])('%s', (_title, encounterId, simulation, expected) => {
    seedForcedManual();
    expect(combatIsManualFor(buildCombat({ encounterId, simulation }))).toBe(
      expected,
    );
  });

  it('keeps Decree automation off a forced-manual node on an open map', () => {
    seedForcedManual();
    const nodes = seedWorldNodes([
      { name: 'Boss', type: 'ExploreNode', mapName: 'Mire' },
      { name: 'Field', type: 'ExploreNode', mapName: 'Mire' },
    ]);

    expect(combatAutomationAllowedAtNode(nodes['Boss'])).toBe(false);
    expect(combatAutomationAllowedAtNode(nodes['Field'])).toBe(true);
  });

  describe('combatRevivePending', () => {
    const fighter = (id: string, hp: number, reviveChance = 0) =>
      buildTestCombatant({
        id,
        hp,
        combatStats: { ...defaultCombatStats(), reviveChance },
      });
    const queue = (...ids: string[]) =>
      ids.map((combatantId) => ({ combatantId }));

    const hero = fighter('hero', 100);
    const foe = fighter('foe', 100);
    const deadHero = fighter('hero', 0, 5);
    const deadFoe = fighter('foe', 0, 5);

    it.each([
      [
        'waits for a wiped enemy side with a roll behind another turn',
        {
          heroes: [hero],
          guardians: [deadFoe],
          turnQueue: queue('hero', 'foe'),
        },
        true,
      ],
      [
        'waits for a wiped party with a roll still queued',
        { heroes: [deadHero], guardians: [foe], turnQueue: queue('hero') },
        true,
      ],
      [
        'does not wait once the turn has been played',
        { heroes: [hero], guardians: [deadFoe], turnQueue: queue('hero') },
        false,
      ],
      [
        'does not wait between rounds',
        { heroes: [hero], guardians: [deadFoe] },
        false,
      ],
      [
        'does not wait for the dead without revive chance',
        {
          heroes: [hero],
          guardians: [fighter('foe', 0)],
          turnQueue: queue('foe'),
        },
        false,
      ],
      [
        'ignores a queued revive on a side that still stands',
        {
          heroes: [hero],
          guardians: [deadFoe, fighter('foe-2', 100)],
          turnQueue: queue('foe'),
        },
        false,
      ],
      [
        'ignores a dead helper, who cannot save a wiped party',
        {
          heroes: [fighter('hero', 0)],
          helpers: [fighter('helper', 0, 5)],
          guardians: [foe],
          turnQueue: queue('hero', 'helper'),
        },
        false,
      ],
    ])('%s', (_title, combat, expected) => {
      expect(combatRevivePending(buildCombat(combat))).toBe(expected);
    });
  });

  describe('combatManualPick', () => {
    const skill = buildEquipmentSkill({ id: 'skill-1' as EquipmentSkillId });
    const hero = buildTestCombatant({ id: 'hero' });
    const summon = buildTestCombatant({ id: 'summon', summonerId: 'hero' });
    const enemyA = buildTestCombatant({ id: 'a', isEnemy: true });
    const enemyB = buildTestCombatant({ id: 'b', isEnemy: true });

    function combatWith(targetId?: string) {
      return buildCombat({
        heroes: [hero, summon],
        guardians: [enemyA, enemyB],
        manualAction: { skillId: skill.id, targetId },
      });
    }

    it('only real heroes take orders, and only in a manual fight', () => {
      seed({ manual: true, sealed: false, auto: false });
      expect(combatantTakesOrders(combatWith(), hero)).toBe(true);
      expect(combatantTakesOrders(combatWith(), summon)).toBe(false);
      seed({ manual: false, sealed: false, auto: false });
      expect(combatantTakesOrders(combatWith(), hero)).toBe(false);
    });

    it('waits only on a started hero turn that has no order or flee yet', () => {
      seed({ manual: true, sealed: false, auto: false });
      const waiting = {
        ...combatWith(),
        manualAction: undefined,
        turnQueue: [{ combatantId: hero.id, awaitingOrders: true }],
      };
      expect(combatManualAwaitingOrders(waiting)).toBe(true);
      expect(
        combatManualAwaitingOrders({
          ...waiting,
          turnQueue: [{ combatantId: hero.id }],
        }),
      ).toBe(false);
      expect(
        combatManualAwaitingOrders({
          ...waiting,
          manualAction: { skillId: skill.id },
        }),
      ).toBe(false);
      expect(combatManualAwaitingOrders({ ...waiting, manualFlee: true })).toBe(
        false,
      );
      seed({ manual: false, sealed: false, auto: false });
      expect(combatManualAwaitingOrders(waiting)).toBe(false);
    });

    it('never asks a fleeing party or a hero with no skills', () => {
      seed({ manual: true, sealed: false, auto: false });
      const fleeing = { ...combatWith(), manualFlee: true };
      expect(combatManualNeedsOrders(fleeing, hero)).toBe(false);
      expect(combatManualNeedsOrders(combatWith(), summon)).toBe(false);
      expect(
        combatManualNeedsOrders(combatWith(), {
          ...hero,
          skillIds: [],
          skillRefs: [],
        }),
      ).toBe(false);
    });

    it('puts the chosen target first', () => {
      seed({ manual: true, sealed: false, auto: false });
      const combat = combatWith('b');
      const pick = combatManualPick(combat, hero, [skill]);
      expect(pick?.skill).toBe(skill);
      expect(pick?.targetMode).toBe('MatchingEnemies');
      expect(pick?.matchingCombatants?.[0]).toBe(enemyB);
      expect(pick?.matchingCombatants).toHaveLength(4);
    });

    describe('with a charged skill', () => {
      const charge = (targets: number, delay: number) =>
        buildEquipmentSkill({
          id: skill.id,
          family: 'Charge',
          delay,
          techniques: [
            ensureEquipmentSkillTechnique({
              targets,
              attributes: ['DamagesTarget'],
              targetBehaviors: [{ behavior: 'NotZeroHealth' }],
              damageScaling: { ...defaultStats(), Strength: 1 },
            }),
          ],
        });

      // The hero's own targetting goes for a; both the player and the Combat Order go for b.
      function cast(manual: boolean, targets = 1, delay = 1): Combat {
        seed({ manual, sealed: false, auto: false });
        const caster = buildTestCombatant({
          id: 'hero',
          skillRefs: [charge(targets, delay)],
          targetting: [{ type: 'Strongest' }],
          totalStats: { ...defaultStats(), Health: 100, Strength: 10 },
          combatOrders: [
            {
              id: 'clause' as CombatOrderClauseId,
              enabled: true,
              condition: {
                type: 'EnemyCountHealthPercent',
                comparator: 'GreaterThanOrEqual',
                count: 1,
                healthDirection: 'Below',
                healthPercent: 60,
              },
              action: {
                type: 'CastSkillFamily',
                family: 'Charge',
                targetMode: 'MatchingEnemies',
              },
            },
          ],
        });
        const combat = {
          ...combatWith('b'),
          heroes: [caster],
          guardians: [enemyA, { ...enemyB, hp: 50 }],
        };
        combatantFinishTurn(combat, caster, true);
        return structuredClone(combat);
      }

      function idsHitOnFire(combat: Combat): string[] {
        const before = combat.guardians.map((c) => c.hp);
        combatantFireDelayedSkills(combat, combat.heroes[0]);
        return combat.guardians
          .filter((c, i) => c.hp !== before[i])
          .map((c) => c.id);
      }

      it('fires on the chosen target once its delay runs out', () => {
        const combat = cast(true, 1, 2);
        expect(idsHitOnFire(combat)).toEqual([]);
        expect(idsHitOnFire(structuredClone(combat))).toEqual(['b']);
      });

      it('still fires on the chosen target when the fight turns automatic mid-charge', () => {
        const combat = cast(true);
        seed({ manual: false, sealed: false, auto: false });
        expect(idsHitOnFire(combat)).toEqual(['b']);
      });

      it('fires on another living enemy when the chosen one died', () => {
        const combat = cast(true);
        combat.guardians[1].hp = 0;
        expect(idsHitOnFire(combat)).toEqual(['a']);
      });

      it('reaches an enemy summoned mid-charge when it has targets to spare', () => {
        const combat = cast(true, 3);
        combat.guardians.push(
          buildTestCombatant({ id: 'late', isEnemy: true }),
        );
        expect(idsHitOnFire(combat)).toEqual(['a', 'b', 'late']);
      });

      it("drops a Combat Order's Matching* override for the hero's own targetting", () => {
        const combat = cast(false);
        const [entry] = combat.heroes[0].delayedSkills ?? [];
        expect(entry.targetMode).toBeUndefined();
        expect(idsHitOnFire(combat)).toEqual(['a']);
      });

      it("fires a charge saved without match ids by the hero's own targetting", () => {
        const combat = cast(true);
        combat.heroes[0].delayedSkills = [
          { skill: charge(1, 1), turnsRemaining: 1 },
        ];
        expect(idsHitOnFire(combat)).toEqual(['a']);
      });
    });

    it('skips every order while fleeing', () => {
      seed({ manual: true, sealed: false, auto: false });
      const combat = { ...combatWith('a'), manualFlee: true };
      expect(combatManualPick(combat, hero, [skill])).toBeUndefined();
    });

    it('escapes only with a hero standing and enemies left', () => {
      const fleeing = { ...combatWith(), manualFlee: true };
      expect(combatManualEscaped(fleeing)).toBe(true);
      expect(combatManualEscaped(combatWith())).toBe(false);
      expect(
        combatManualEscaped({
          ...fleeing,
          heroes: [{ ...hero, hp: 0 }, summon],
        }),
      ).toBe(false);
      expect(
        combatManualEscaped({ ...fleeing, guardians: [{ ...enemyA, hp: 0 }] }),
      ).toBe(false);
    });

    it('loses the turn when the order is missing or unusable', () => {
      seed({ manual: true, sealed: false, auto: false });
      expect(combatManualPick(combatWith('a'), hero, [])).toBeUndefined();
      expect(
        combatManualPick(
          { ...combatWith('a'), manualAction: undefined },
          hero,
          [skill],
        ),
      ).toBeUndefined();
    });
  });
});
