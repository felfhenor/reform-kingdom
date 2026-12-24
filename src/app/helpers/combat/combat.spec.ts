// @vitest-environment jsdom
import type * as RngHelper from '@helpers/rng';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

vi.mock('@helpers/combat/combat-combatant-hp');
vi.mock('@helpers/combat/combat-cover');
vi.mock('@helpers/combat/combat-damage');
vi.mock('@helpers/combat/combat-damage-amount');
vi.mock('@helpers/combat/combat-end');
vi.mock('@helpers/combat/combat-ep-regen');
vi.mock('@helpers/combat/combat-order-evaluation');
vi.mock('@helpers/combat/combat-statuseffects');
vi.mock('@helpers/combat/combat-stats');
vi.mock('@helpers/combat/combat-targetting');
vi.mock('@helpers/rng', async (importOriginal) => ({
  ...(await importOriginal<typeof RngHelper>()),
  rngChoiceWeighted: vi.fn(),
  rngSucceedsChance: vi.fn(() => false),
}));

import {
  combatantTakeTurn,
  combatDoCombatIteration,
} from '@helpers/combat/combat';
import {
  combatantIsDead,
  combatCombatantTakeDamage,
} from '@helpers/combat/combat-combatant-hp';
import {
  combatCoveringAlly,
  combatRecordCoverDeath,
} from '@helpers/combat/combat-cover';
import { combatApplySkillToTarget } from '@helpers/combat/combat-damage';
import { techniqueHasAttribute } from '@helpers/combat/combat-damage-amount';
import { combatantDamageEvents } from '@helpers/combat/combat-damage-events';
import { combatCheckIfOver, isCombatOver } from '@helpers/combat/combat-end';
import { combatantRegenEp } from '@helpers/combat/combat-ep-regen';
import { combatLog } from '@helpers/combat/combat-log';
import { pickSkillFromCombatOrders } from '@helpers/combat/combat-order-evaluation';
import { combatantSkillCastEvents } from '@helpers/combat/combat-skill-events';
import {
  combatCombatantCombatStatSucceedsChance,
  combatCombatantSkillEpCost,
} from '@helpers/combat/combat-stats';
import {
  combatCanTakeTurn,
  combatExpireCombatantStatusEffects,
  combatTickCombatantStatusEffects,
  combatUnapplyAllStatusEffects,
} from '@helpers/combat/combat-statuseffects';
import {
  combatantSkills,
  combatAvailableSkillsForCombatant,
  combatGetPossibleCombatantTargetsForSkill,
  combatGetPossibleCombatantTargetsForSkillTechnique,
  combatGetTargetsForTechnique,
} from '@helpers/combat/combat-targetting';
import { ensureMonster } from '@helpers/content/ensure-monster';
import {
  ensureEquipmentSkillTechnique,
  ensureSkill,
} from '@helpers/content/ensure-skill';
import { defaultStats } from '@helpers/defaults';
import { rngChoiceWeighted, rngSucceedsChance } from '@helpers/rng';
import {
  updateGamestate,
  worldCombatState,
  worldPartyState,
} from '@helpers/state-game';
import type {
  Combat,
  Combatant,
  CombatOrderClause,
  CombatOrderClauseId,
  CombatStat,
  EquipmentSkill,
  EquipmentSkillContentTechnique,
  EquipmentSkillId,
  JobId,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

import {
  buildCharacter,
  buildCombat,
  buildMonsterCombatant,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';

const target = buildMonsterCombatant(ensureMonster({ name: 'Target' }), {
  id: 'target-1',
});

const castFireball: CombatOrderClause = {
  id: 'clause-1' as CombatOrderClauseId,
  enabled: true,
  condition: { type: 'Always' },
  action: { type: 'CastSkillFamily', family: 'Fireball' },
};

function skill(id: string, overrides: Partial<EquipmentSkill> = {}) {
  return ensureSkill({
    id: id as EquipmentSkillId,
    name: id,
    techniques: [{ targets: 1 } as EquipmentSkillContentTechnique],
    ...overrides,
  });
}

// Built from a monster: a hero combatant would route through the automocked combat-stats and come out without combatStats.
function caster(overrides: Partial<Combatant> = {}): Combatant {
  const monster = ensureMonster({
    name: 'Caster',
    baseStats: { ...defaultStats(), Health: 40, Energy: 15 },
  });
  return buildMonsterCombatant(monster, {
    id: 'caster-1',
    isEnemy: false,
    ...overrides,
  });
}

function available(...skills: EquipmentSkill[]): void {
  vi.mocked(combatAvailableSkillsForCombatant).mockReturnValue(skills);
}

function rollsSucceed(...stats: CombatStat[]): void {
  vi.mocked(combatCombatantCombatStatSucceedsChance).mockImplementation(
    (_combatant, stat) => stats.includes(stat),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(combatantIsDead).mockReturnValue(false);
  vi.mocked(combatCanTakeTurn).mockReturnValue(true);
  vi.mocked(isCombatOver).mockReturnValue(false);
  vi.mocked(rngSucceedsChance).mockReturnValue(false);
  vi.mocked(combatCombatantCombatStatSucceedsChance).mockReturnValue(false);
  vi.mocked(combatCombatantSkillEpCost).mockReturnValue(0);
  vi.mocked(techniqueHasAttribute).mockReturnValue(false);
  vi.mocked(combatGetPossibleCombatantTargetsForSkill).mockReturnValue([
    target,
  ]);
  vi.mocked(combatGetPossibleCombatantTargetsForSkillTechnique).mockReturnValue(
    [target],
  );
  vi.mocked(combatGetTargetsForTechnique).mockReturnValue([]);
  vi.mocked(pickSkillFromCombatOrders).mockReturnValue(undefined);
  available();
  vi.mocked(rngChoiceWeighted).mockImplementation((skills) => skills[0]);
  combatantSkillCastEvents.set([]);
  combatantDamageEvents.set([]);
});

describe('combatDoCombatIteration', () => {
  it('waits out a start delay one tick at a time before running any round', () => {
    available(skill('weighted'));
    seedGamestate(
      (state) =>
        (state.world.combat = buildCombat({
          rounds: 0,
          heroes: [caster()],
          startDelayTicks: 2,
        })),
    );

    inTick(combatDoCombatIteration);
    inTick(combatDoCombatIteration);
    expect(worldCombatState()).toMatchObject({ rounds: 0, startDelayTicks: 0 });
    expect(combatantSkillCastEvents()).toEqual([]);

    inTick(combatDoCombatIteration);
    expect(worldCombatState()?.rounds).toBe(1);
  });

  describe('manual fights', () => {
    const weighted = skill('weighted');
    const foe = (id: string, agility = 0) =>
      caster({
        id,
        isEnemy: true,
        totalStats: { ...defaultStats(), Health: 40, Agility: agility },
      });

    function manualFight(overrides: Partial<Combat>): void {
      available(weighted);
      vi.mocked(combatantSkills).mockReturnValue([weighted]);
      seedGamestate((state) => {
        state.globalEffectSums.manualCombat = true;
        state.world.combat = buildCombat({ rounds: 0, ...overrides });
      });
    }

    function order(): void {
      inTick(() =>
        updateGamestate((state) => {
          state.world.combat!.manualAction = { skillId: weighted.id };
          return state;
        }),
      );
    }

    const casters = () => combatantSkillCastEvents().map((e) => e.combatantId);

    it('opens a round on its own tick, then plays one turn per tick', () => {
      manualFight({ guardians: [foe('fast', 10), foe('slow')] });

      inTick(combatDoCombatIteration);
      expect(casters()).toEqual([]);
      expect(worldCombatState()?.turnQueue).toHaveLength(2);

      inTick(combatDoCombatIteration);
      expect(casters()).toEqual(['fast']);
      expect(worldCombatState()?.rounds).toBe(0);

      inTick(combatDoCombatIteration);
      expect(casters()).toEqual(['fast', 'slow']);
      expect(worldCombatState()).toMatchObject({ rounds: 1 });
      expect(worldCombatState()?.turnQueue).toBeUndefined();
    });

    it('leaves the end check for the next tick so the last hit is shown', () => {
      manualFight({ guardians: [foe('fast', 10), foe('slow')] });
      const before = worldCombatState();

      inTick(combatDoCombatIteration);
      expect(combatCheckIfOver).toHaveBeenCalledExactlyOnceWith(before);
    });

    it("stops at a hero's turn until its order arrives", () => {
      manualFight({ heroes: [caster()] });

      inTick(combatDoCombatIteration);
      inTick(combatDoCombatIteration);
      const waiting = worldCombatState();
      expect(waiting?.turnQueue?.[0]).toMatchObject({ awaitingOrders: true });

      inTick(combatDoCombatIteration);
      expect(worldCombatState()).toBe(waiting);
      expect(casters()).toEqual([]);

      order();
      inTick(combatDoCombatIteration);
      expect(casters()).toEqual(['caster-1']);
      expect(worldCombatState()).toMatchObject({ rounds: 1 });
      expect(worldCombatState()?.manualAction).toBeUndefined();
    });

    it('asks again for a blessed extra turn, but only once', () => {
      rollsSucceed('repeatActionChance');
      manualFight({ heroes: [caster()] });

      inTick(combatDoCombatIteration);
      inTick(combatDoCombatIteration);
      order();
      inTick(combatDoCombatIteration);
      expect(worldCombatState()?.turnQueue).toEqual([
        { combatantId: 'caster-1', bonus: true },
      ]);

      inTick(combatDoCombatIteration);
      order();
      inTick(combatDoCombatIteration);
      expect(casters()).toEqual(['caster-1', 'caster-1']);
      expect(worldCombatState()).toMatchObject({ rounds: 1 });
    });

    it("plays the dead's skipped turns along with the next one", () => {
      vi.mocked(combatantIsDead).mockImplementation((c) => c.id === 'dead');
      manualFight({ guardians: [foe('dead', 10), foe('alive')] });

      inTick(combatDoCombatIteration);
      inTick(combatDoCombatIteration);
      expect(casters()).toEqual(['alive']);
      expect(worldCombatState()).toMatchObject({ rounds: 1 });
    });

    it('lets the rest of the round play out, then escapes', () => {
      const hero = caster({
        totalStats: { ...defaultStats(), Health: 40, Agility: 10 },
      });
      manualFight({ heroes: [hero], guardians: [foe('foe')] });

      inTick(combatDoCombatIteration);
      inTick(() =>
        updateGamestate((state) => {
          state.world.combat!.manualFlee = true;
          return state;
        }),
      );
      inTick(combatDoCombatIteration);
      expect(casters()).toEqual([]);
      expect(worldCombatState()).toBeDefined();

      inTick(combatDoCombatIteration);
      expect(casters()).toEqual(['foe']);
      expect(worldCombatState()).toBeUndefined();
      expect(combatLog().map(({ message }) => message)).toContain(
        'The party escaped!',
      );
    });

    it('keeps the HP and EP the fight left each hero with after an escape', () => {
      const stats = { ...defaultStats(), Health: 40, Energy: 15 };
      const hurt = buildCharacter({ stats, hp: 40, ep: 15 });
      const dead = buildCharacter({ stats, hp: 40, ep: 15 });
      vi.mocked(combatantIsDead).mockImplementation((c) => c.hp <= 0);
      vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);
      vi.mocked(combatApplySkillToTarget).mockImplementationOnce((combat) => {
        combat.heroes[0].hp = 12;
      });
      manualFight({
        heroes: [
          caster({ id: hurt.id, hp: 30, ep: 4 }),
          caster({ id: dead.id, hp: 0, ep: 6 }),
        ],
        guardians: [foe('foe')],
        turnQueue: [{ combatantId: 'foe' }],
        manualFlee: true,
      });
      inTick(() =>
        updateGamestate((state) => {
          state.world.party = [hurt, dead];
          return state;
        }),
      );

      inTick(combatDoCombatIteration);

      expect(worldCombatState()).toBeUndefined();
      expect(worldPartyState()).toMatchObject([
        { id: hurt.id, hp: 12, ep: 4 },
        { id: dead.id, hp: 0, ep: 6 },
      ]);
    });
  });

  it('commits the round on a copy, leaving the previous round untouched', () => {
    const previous = buildCombat({ rounds: 1, heroes: [caster()] });
    const snapshot = structuredClone(previous);
    seedGamestate((state) => (state.world.combat = previous));

    inTick(combatDoCombatIteration);

    const committed = worldCombatState();
    expect(committed).not.toBe(previous);
    expect(committed?.rounds).toBe(2);
    expect(committed?.heroes[0]).not.toBe(previous.heroes[0]);
    expect(previous).toEqual(snapshot);
  });

  it('skips a combatant replaced earlier in the round', () => {
    const fast = caster({
      totalStats: { ...defaultStats(), Health: 40, Agility: 10 },
    });
    const summon = caster({ id: 'summon-1', summonerId: 'caster-1' });
    available(skill('weighted'));
    vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);
    vi.mocked(combatApplySkillToTarget).mockImplementation((combat) => {
      combat.helpers = [];
    });
    seedGamestate(
      (state) =>
        (state.world.combat = buildCombat({
          heroes: [fast],
          helpers: [summon],
        })),
    );

    inTick(combatDoCombatIteration);

    expect(combatantSkillCastEvents().map((e) => e.combatantId)).toEqual([
      'caster-1',
    ]);
  });

  it('runs one free hero-only round for an ambush, without counting it', () => {
    const hero = caster({ id: 'hero-1' });
    const helper = caster({ id: 'helper-1' });
    const guardian = caster({ id: 'guardian-1', isEnemy: true });
    available(skill('weighted'));
    seedGamestate(
      (state) =>
        (state.world.combat = buildCombat({
          rounds: 3,
          heroes: [hero],
          helpers: [helper],
          guardians: [guardian],
          ambushedBy: 'Rin',
        })),
    );

    inTick(combatDoCombatIteration);

    expect(combatantSkillCastEvents().map((e) => e.combatantId)).toEqual([
      'hero-1',
    ]);
    expect(worldCombatState()).toMatchObject({ rounds: 3 });
    expect(worldCombatState()?.ambushedBy).toBeUndefined();
    expect(combatLog().map(({ message }) => message)).toContain(
      '**Rin** sprung an ambush!',
    );
    expect(combatCheckIfOver).toHaveBeenCalled();

    combatantSkillCastEvents.set([]);
    inTick(combatDoCombatIteration);

    expect(worldCombatState()?.rounds).toBe(4);
    expect(
      sortBy(combatantSkillCastEvents().map((e) => e.combatantId)),
    ).toEqual(['guardian-1', 'helper-1', 'hero-1']);
  });
});

describe('combatantTakeTurn when dead', () => {
  beforeEach(() => vi.mocked(combatantIsDead).mockReturnValueOnce(true));

  it('skips the turn entirely without a revive', () => {
    vi.mocked(rngSucceedsChance).mockReturnValue(false);

    expect(combatantTakeTurn(buildCombat(), caster())).toEqual({});
    expect(combatTickCombatantStatusEffects).not.toHaveBeenCalled();
  });

  it('revives to full health, clearing status effects, and then takes the turn', () => {
    vi.mocked(rngSucceedsChance).mockReturnValue(true);
    const combatant = caster({ hp: 0 });

    combatantTakeTurn(buildCombat(), combatant);

    expect(combatCombatantTakeDamage).toHaveBeenCalledWith(
      combatant,
      -combatant.totalStats.Health,
    );
    expect(combatUnapplyAllStatusEffects).toHaveBeenCalled();
    expect(combatTickCombatantStatusEffects).toHaveBeenCalled();
  });
});

describe('combatantTakeTurn skill selection', () => {
  it('spends the chosen skill and emits a cast event for it', () => {
    available(skill('fireball', { name: 'Fireball', sprite: '0042' }));
    const combatant = caster();

    combatantTakeTurn(buildCombat(), combatant);

    expect(combatant.skillUses['fireball' as EquipmentSkillId]).toBe(1);
    expect(combatantSkillCastEvents()).toMatchObject([
      { combatantId: 'caster-1', skillName: 'Fireball', skillSprite: '0042' },
    ]);
  });

  it('spends the combatant-adjusted EP cost', () => {
    available(skill('fireball', { epCost: 10 }));
    vi.mocked(combatCombatantSkillEpCost).mockReturnValue(15);
    const combatant = caster({ ep: 15 });

    combatantTakeTurn(buildCombat(), combatant);

    expect(combatant.ep).toBe(0);
  });

  it.each([
    [
      'regens EP after a free skill',
      {
        skills: [skill('free')],
        epCost: 0,
        canAct: true,
        flee: false,
        over: false,
        regens: 1,
      },
    ],
    [
      'regens EP with nothing to use',
      {
        skills: [] as EquipmentSkill[],
        epCost: 0,
        canAct: true,
        flee: false,
        over: false,
        regens: 1,
      },
    ],
    [
      'does not regen after a paid skill',
      {
        skills: [skill('paid')],
        epCost: 5,
        canAct: true,
        flee: false,
        over: false,
        regens: 0,
      },
    ],
    [
      'does not regen on a lost turn',
      {
        skills: [skill('free')],
        epCost: 0,
        canAct: false,
        flee: false,
        over: false,
        regens: 0,
      },
    ],
    [
      'does not regen while the party flees',
      {
        skills: [skill('free')],
        epCost: 0,
        canAct: true,
        flee: true,
        over: false,
        regens: 0,
      },
    ],
    [
      'does not regen once the fight is decided',
      {
        skills: [] as EquipmentSkill[],
        epCost: 0,
        canAct: true,
        flee: false,
        over: true,
        regens: 0,
      },
    ],
  ])('%s', (_title, { skills, epCost, canAct, flee, over, regens }) => {
    available(...skills);
    vi.mocked(combatCombatantSkillEpCost).mockReturnValue(epCost);
    vi.mocked(combatCanTakeTurn).mockReturnValue(canAct);
    vi.mocked(isCombatOver).mockReturnValue(over);

    combatantTakeTurn(buildCombat({ manualFlee: flee }), caster());

    expect(combatantRegenEp).toHaveBeenCalledTimes(regens);
  });

  it('uses the Combat Orders pick when the hero has configured orders', () => {
    const ordered = skill('ordered');
    available(skill('weighted'), ordered);
    vi.mocked(pickSkillFromCombatOrders).mockReturnValue({ skill: ordered });
    const combatant = caster({ combatOrders: [castFireball] });

    combatantTakeTurn(buildCombat(), combatant);

    expect(combatant.skillUses).toEqual({ ordered: 1 });
  });

  it('falls back to weighted-random without consulting orders when none are configured, or for enemies', () => {
    available(skill('weighted'));
    vi.mocked(pickSkillFromCombatOrders).mockReturnValue({
      skill: skill('ordered'),
    });
    const hero = caster();
    const enemy = caster({ isEnemy: true, combatOrders: [castFireball] });

    combatantTakeTurn(buildCombat(), hero);
    combatantTakeTurn(buildCombat(), enemy);

    expect(pickSkillFromCombatOrders).not.toHaveBeenCalled();
    expect(hero.skillUses).toEqual({ weighted: 1 });
    expect(enemy.skillUses).toEqual({ weighted: 1 });
  });

  it('only weighs skills that have a possible target', () => {
    const targetless = skill('targetless');
    available(targetless, skill('targeted'));
    vi.mocked(combatGetPossibleCombatantTargetsForSkill).mockImplementation(
      (_combat, _combatant, candidate) =>
        candidate.id === targetless.id ? [] : [target],
    );

    combatantTakeTurn(buildCombat(), caster());

    expect(vi.mocked(rngChoiceWeighted).mock.calls[0][0]).toEqual([
      skill('targeted'),
    ]);
  });
});

describe('combatantTakeTurn targeting', () => {
  function targetPriorityUsed() {
    return vi.mocked(combatGetTargetsForTechnique).mock.calls[0][3];
  }

  it("targets by the combatant's own priority list without an order override", () => {
    available(skill('weighted'));
    const priority = [
      { type: 'Random' as const, jobId: 'healer' as JobId },
      { type: 'Random' as const },
    ];

    combatantTakeTurn(buildCombat(), caster({ targetting: priority }));

    expect(targetPriorityUsed()).toEqual(priority);
  });

  it("lets a Combat Order's targetMode override the combatant's own list", () => {
    const ordered = skill('ordered');
    available(ordered);
    vi.mocked(pickSkillFromCombatOrders).mockReturnValue({
      skill: ordered,
      targetMode: 'Weakest',
    });

    combatantTakeTurn(
      buildCombat(),
      caster({
        targetting: [{ type: 'Random' }],
        combatOrders: [castFireball],
      }),
    );

    expect(targetPriorityUsed()).toEqual([{ type: 'Weakest' }]);
  });

  it("keeps the order's targetMode off an echoed hit, which picks its own targets", () => {
    const ordered = {
      ...skill('ordered'),
      techniques: [
        { targets: 1 } as EquipmentSkillContentTechnique,
        {
          targets: 1,
          echoOf: 'echoed' as EquipmentSkillId,
        } as EquipmentSkillContentTechnique,
      ],
    };
    available(ordered);
    vi.mocked(pickSkillFromCombatOrders).mockReturnValue({
      skill: ordered,
      targetMode: 'Weakest',
    });

    combatantTakeTurn(
      buildCombat(),
      caster({
        targetting: [{ type: 'Random' }],
        combatOrders: [castFireball],
      }),
    );

    const priorities = vi
      .mocked(combatGetTargetsForTechnique)
      .mock.calls.map((call) => call[3]);
    expect(priorities).toEqual([[{ type: 'Weakest' }], [{ type: 'Random' }]]);
  });

  it('applies an echoed hit as the echoed skill, so it logs and boosts as that skill', () => {
    const echoed = skill('echoed');
    seedContent([echoed]);
    const host = {
      ...skill('host'),
      techniques: [
        { targets: 1 } as EquipmentSkillContentTechnique,
        {
          targets: 1,
          echoOf: echoed.id,
        } as EquipmentSkillContentTechnique,
      ],
    };
    available(host);
    vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);

    combatantTakeTurn(buildCombat(), caster());

    expect(
      vi.mocked(combatApplySkillToTarget).mock.calls.map((call) => call[3].id),
    ).toEqual([host.id, echoed.id]);
  });

  it("drops the order's targetMode override when confusion redirects the technique", () => {
    const ordered = skill('ordered');
    available(ordered);
    vi.mocked(pickSkillFromCombatOrders).mockReturnValue({
      skill: ordered,
      targetMode: 'MatchingEnemies',
    });
    rollsSucceed('redirectionChance');
    const priority = [{ type: 'Weakest' as const }];
    const combatant = caster({
      targetting: priority,
      combatOrders: [castFireball],
    });

    combatantTakeTurn(buildCombat(), combatant);

    expect(
      vi.mocked(combatGetPossibleCombatantTargetsForSkillTechnique).mock
        .calls[0][4],
    ).toBe(true);
    expect(targetPriorityUsed()).toEqual(priority);
  });

  it('sends the hit to a covering ally and logs the cover', () => {
    const guard = caster({ id: 'guard-1', name: 'Guard' });
    available(skill('weighted'));
    vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);
    vi.mocked(combatCoveringAlly).mockReturnValueOnce(guard);

    const combat = buildCombat();
    combatantTakeTurn(combat, caster());

    expect(combatApplySkillToTarget).toHaveBeenCalledOnce();
    expect(vi.mocked(combatApplySkillToTarget).mock.calls[0][2]).toBe(guard);
    expect(combatLog()[0].message).toContain('covers');
    expect(combatRecordCoverDeath).toHaveBeenCalledWith(combat, guard);
  });

  it('emits a miss on the target instead of applying the technique when the miss roll succeeds', () => {
    available(skill('weighted'));
    vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);
    rollsSucceed('missChance');

    combatantTakeTurn(buildCombat(), caster());

    expect(combatApplySkillToTarget).not.toHaveBeenCalled();
    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: 'target-1', amount: 0, variant: 'miss' },
    ]);
  });

  it('ignores the miss roll for a NeverMisses technique', () => {
    available(skill('weighted'));
    vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);
    vi.mocked(techniqueHasAttribute).mockImplementation(
      (_tech, attribute) => attribute === 'NeverMisses',
    );
    rollsSucceed('missChance');

    combatantTakeTurn(buildCombat(), caster());

    expect(combatApplySkillToTarget).toHaveBeenCalledOnce();
  });

  it('misses when a below-100 accuracy roll fails, and hits when it succeeds', () => {
    const inaccurate = skill('inaccurate', {
      techniques: [ensureEquipmentSkillTechnique({ accuracy: 70 })],
    });
    available(inaccurate);
    vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);

    combatantTakeTurn(buildCombat(), caster());
    expect(combatApplySkillToTarget).not.toHaveBeenCalled();
    expect(rngSucceedsChance).toHaveBeenCalledWith(70, expect.anything());

    vi.mocked(rngSucceedsChance).mockReturnValue(true);
    combatantTakeTurn(buildCombat(), caster());
    expect(combatApplySkillToTarget).toHaveBeenCalledOnce();
  });

  it('always hits at 100 accuracy, even when every roll fails', () => {
    available(skill('weighted'));
    vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);

    combatantTakeTurn(buildCombat(), caster());

    expect(combatApplySkillToTarget).toHaveBeenCalledOnce();
  });

  it('applies the technique twice when the strike-again roll succeeds', () => {
    available(skill('weighted'));
    vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);
    rollsSucceed('skillStrikeAgainChance');

    combatantTakeTurn(buildCombat(), caster());

    expect(combatApplySkillToTarget).toHaveBeenCalledTimes(2);
  });

  it('never strikes again with a summon technique', () => {
    available(
      skill('summon', {
        techniques: [
          ensureEquipmentSkillTechnique({ summonMonsterIds: ['wolf'] }),
        ],
      }),
    );
    vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);
    rollsSucceed('skillStrikeAgainChance');

    combatantTakeTurn(buildCombat(), caster());

    expect(combatApplySkillToTarget).toHaveBeenCalledTimes(1);
  });
});

describe('combatantTakeTurn status effect timing', () => {
  function callOrder(): string[] {
    const tick = vi.mocked(combatTickCombatantStatusEffects).mock;
    const roll = vi.mocked(combatCombatantCombatStatSucceedsChance).mock;
    const expire = vi.mocked(combatExpireCombatantStatusEffects).mock;
    const calls = [
      ...tick.calls.map((call, i) => ({
        name: `tick:${call[2]}`,
        order: tick.invocationCallOrder[i],
      })),
      ...roll.calls.map((call, i) => ({
        name: `roll:${call[1]}`,
        order: roll.invocationCallOrder[i],
      })),
      ...expire.calls.map((_, i) => ({
        name: 'expire',
        order: expire.invocationCallOrder[i],
      })),
    ];
    return sortBy(calls, (c) => c.order).map((c) => c.name);
  }

  it('expires effects only after the stun roll, so a final-turn stun still lands', () => {
    available(skill('weighted'));
    rollsSucceed('stunChance');
    const combatant = caster();

    combatantTakeTurn(buildCombat(), combatant);

    expect(combatant.skillUses).toEqual({});
    expect(callOrder()).toEqual([
      'tick:TurnStart',
      'roll:stunChance',
      'tick:TurnEnd',
      'expire',
    ]);
  });

  it('still ticks TurnEnd effects when frozen, without rolling for an extra turn', () => {
    vi.mocked(combatCanTakeTurn).mockReturnValue(false);

    expect(combatantTakeTurn(buildCombat(), caster())).toEqual({});
    expect(callOrder()).toEqual(['tick:TurnStart', 'tick:TurnEnd', 'expire']);
  });

  it('skips TurnEnd and expiry when the TurnStart tick kills the combatant', () => {
    vi.mocked(combatantIsDead)
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);

    combatantTakeTurn(buildCombat(), caster());

    expect(callOrder()).toEqual(['tick:TurnStart']);
  });

  it('grants no extra turn when the TurnEnd tick kills the combatant, even on a successful repeat-action roll', () => {
    available(skill('weighted'));
    rollsSucceed('repeatActionChance');
    vi.mocked(combatantIsDead).mockImplementation(
      (combatant) => combatant.hp <= 0,
    );
    vi.mocked(combatTickCombatantStatusEffects).mockImplementation(
      (_combat, combatant, trigger) => {
        if (trigger === 'TurnEnd') combatant.hp = 0;
      },
    );
    onTestFinished(() => {
      vi.mocked(combatTickCombatantStatusEffects).mockReset();
    });

    expect(
      combatantTakeTurn(buildCombat(), caster()).takeAnotherTurn,
    ).toBeFalsy();
    expect(callOrder()).toContain('tick:TurnEnd');
  });

  it('grants another turn when the repeat-action roll succeeds after acting', () => {
    available(skill('weighted'));
    rollsSucceed('repeatActionChance');

    expect(combatantTakeTurn(buildCombat(), caster())).toEqual({
      takeAnotherTurn: true,
    });
  });
});

describe('combatantTakeTurn delayed skills', () => {
  const charged = skill('charged', { name: 'Charged Strike', delay: 2 });

  beforeEach(() => {
    vi.mocked(combatGetTargetsForTechnique).mockReturnValue([target]);
  });

  function castThenIdle(combatant: Combatant, idleTurns: number): void {
    available(charged);
    combatantTakeTurn(buildCombat(), combatant);
    available();
    for (let i = 0; i < idleTurns; i++) {
      combatantTakeTurn(buildCombat(), combatant);
    }
  }

  it('spends the skill on cast but only queues it', () => {
    const combatant = caster();

    castThenIdle(combatant, 0);

    expect(combatant.skillUses['charged' as EquipmentSkillId]).toBe(1);
    expect(combatant.delayedSkills).toEqual([
      { id: expect.any(String), skill: charged, turnsRemaining: 2 },
    ]);
    expect(combatApplySkillToTarget).not.toHaveBeenCalled();
  });

  it("fires at the start of the caster's delay-th turn, before TurnStart effects", () => {
    const combatant = caster();

    castThenIdle(combatant, 1);
    expect(combatApplySkillToTarget).not.toHaveBeenCalled();

    vi.mocked(combatTickCombatantStatusEffects).mockClear();
    combatantTakeTurn(buildCombat(), combatant);

    expect(combatApplySkillToTarget).toHaveBeenCalledOnce();
    expect(
      vi.mocked(combatApplySkillToTarget).mock.invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(combatTickCombatantStatusEffects).mock.invocationCallOrder[0],
    );
    expect(combatant.delayedSkills).toEqual([]);
  });

  it('fires even when the caster then loses their turn', () => {
    const combatant = caster();
    castThenIdle(combatant, 1);
    vi.mocked(combatCanTakeTurn).mockReturnValue(false);

    combatantTakeTurn(buildCombat(), combatant);

    expect(combatApplySkillToTarget).toHaveBeenCalledOnce();
  });

  it("keeps the cast's Combat Order target override for when it fires", () => {
    const combatant = caster({ combatOrders: [castFireball] });
    vi.mocked(pickSkillFromCombatOrders).mockReturnValue({
      skill: charged,
      targetMode: 'Weakest',
    });
    castThenIdle(combatant, 1);
    vi.mocked(combatGetTargetsForTechnique).mockClear();

    combatantTakeTurn(buildCombat(), combatant);

    expect(vi.mocked(combatGetTargetsForTechnique).mock.calls[0][3]).toEqual([
      { type: 'Weakest' },
    ]);
  });

  it('stops a ready batch and ends the turn once the caster dies mid-batch', () => {
    const combatant = caster();
    available(charged);
    combatantTakeTurn(buildCombat(), combatant);
    combatantTakeTurn(buildCombat(), combatant);
    combatant.delayedSkills?.forEach((entry) => (entry.turnsRemaining = 1));
    vi.mocked(combatApplySkillToTarget).mockImplementationOnce(() =>
      vi.mocked(combatantIsDead).mockReturnValue(true),
    );
    vi.mocked(combatTickCombatantStatusEffects).mockClear();

    combatantTakeTurn(buildCombat(), combatant);

    expect(combatApplySkillToTarget).toHaveBeenCalledOnce();
    expect(combatTickCombatantStatusEffects).not.toHaveBeenCalled();
  });

  it('keeps overlapping casts as separate delays', () => {
    const combatant = caster();
    available(charged);

    combatantTakeTurn(buildCombat(), combatant);
    combatantTakeTurn(buildCombat(), combatant);
    expect(combatant.delayedSkills).toHaveLength(2);

    available();
    combatantTakeTurn(buildCombat(), combatant);
    expect(combatApplySkillToTarget).toHaveBeenCalledOnce();

    combatantTakeTurn(buildCombat(), combatant);
    expect(combatApplySkillToTarget).toHaveBeenCalledTimes(2);
  });
});

describe('combatantTakeTurn element pool and cooldowns', () => {
  const empty = { Fire: 0, Water: 0, Earth: 0, Air: 0 };
  const fireTech = ensureEquipmentSkillTechnique({ elements: ['Fire'] });
  const fireball = skill('fireball', { techniques: [fireTech] });
  const inferno = skill('inferno', {
    techniques: [fireTech],
    elementCosts: { ...empty, Fire: 2 },
    cooldown: 2,
  });

  it('fills the pool from an elemental skill, hit or miss', () => {
    const combat = buildCombat();
    rollsSucceed('missChance');
    available(fireball);

    combatantTakeTurn(combat, caster());

    expect(combat.elements).toEqual({ ...empty, Fire: 1 });
  });

  it('pays element costs on cast without also filling', () => {
    const combat = buildCombat({ elements: { ...empty, Fire: 2 } });
    available(inferno);

    combatantTakeTurn(combat, caster());

    expect(combat.elements).toEqual(empty);
  });

  it('starts the cooldown on cast and ticks it even while stunned', () => {
    const combatant = caster();
    available(inferno);
    combatantTakeTurn(
      buildCombat({ elements: { ...empty, Fire: 2 } }),
      combatant,
    );
    available();
    rollsSucceed('stunChance');

    combatantTakeTurn(buildCombat(), combatant);
    combatantTakeTurn(buildCombat(), combatant);

    expect(combatant.skillCooldowns).toEqual({
      ['inferno' as EquipmentSkillId]: 1,
    });
  });

  it('gives monsters, allied ones included, priority to an available special skill', () => {
    const slam = skill('slam', { special: true });
    available(fireball, slam);

    combatantTakeTurn(buildCombat(), caster());

    expect(rngChoiceWeighted).not.toHaveBeenCalled();
    expect(combatantSkillCastEvents()[0].skillName).toBe('slam');
  });

  it('leaves special skills to the weighted roll for non-monsters', () => {
    const slam = skill('slam', { special: true });
    available(fireball, slam);

    combatantTakeTurn(buildCombat(), caster({ monsterId: undefined }));

    expect(rngChoiceWeighted).toHaveBeenCalled();
  });

  describe('delayed', () => {
    const charged = skill('charged', {
      techniques: [fireTech],
      elementCosts: { ...empty, Earth: 2 },
      delay: 1,
    });

    it('pays costs on the cast turn and releases without rechecking or refilling', () => {
      const combat = buildCombat({
        elements: { ...empty, Earth: 2, Water: 2 },
      });
      const combatant = caster();
      available(charged);
      combatantTakeTurn(combat, combatant);
      expect(combat.elements).toEqual({ ...empty, Water: 2 });

      available();
      combatantTakeTurn(combat, combatant);

      expect(combatantSkillCastEvents()).toHaveLength(2);
      expect(combat.elements).toEqual({ ...empty, Water: 2 });
    });

    it('keeps the paid costs spent when the queue is cleared before release', () => {
      const combat = buildCombat({
        elements: { ...empty, Earth: 2, Water: 2 },
      });
      const combatant = caster();
      available(charged);
      combatantTakeTurn(combat, combatant);
      combatant.delayedSkills = [];

      available();
      combatantTakeTurn(combat, combatant);

      expect(combatantSkillCastEvents()).toHaveLength(1);
      expect(combat.elements).toEqual({ ...empty, Water: 2 });
    });

    it('releases a skill copy saved before the element fields existed', () => {
      const legacy = { ...skill('legacy', { techniques: [fireTech] }) };
      delete (legacy as Partial<EquipmentSkill>).elementCosts;
      const combat = buildCombat();
      const combatant = caster({
        delayedSkills: [{ skill: legacy, turnsRemaining: 1 }],
      });

      combatantTakeTurn(combat, combatant);

      expect(combat.elements).toEqual({ ...empty, Fire: 1 });
    });
  });
});
