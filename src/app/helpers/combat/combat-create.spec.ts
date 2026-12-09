import {
  backfillCombatResistances,
  combatantDisplayName,
  combatantFromCharacter,
  combatantFromMonster,
  combatantIndexLabel,
  combatantsFromTownGuardians,
  combatCreateForEncounter,
} from '@helpers/combat/combat-create';
import {
  DEBUFF_POTENCY_PER_RANK,
  MONSTER_INITIATIVE_PERCENT_PER_LEVEL,
} from '@helpers/config';
import { ensureEdict } from '@helpers/content/ensure-edict';
import { ensureEquipment } from '@helpers/content/ensure-item';
import { ensureJob } from '@helpers/content/ensure-job';
import {
  ensureMonster,
  ensureMonsterSkill,
} from '@helpers/content/ensure-monster';
import { ensureSkill } from '@helpers/content/ensure-skill';
import { ensureSkillTreeNode } from '@helpers/content/ensure-skilltreenode';
import { ensureStatusEffect } from '@helpers/content/ensure-statuseffect';
import {
  defaultCombatStats,
  defaultEquipment,
  defaultResistances,
  defaultStats,
  defaultTagResistances,
} from '@helpers/defaults';
import { recomputeGlobalEffectSums } from '@helpers/hero/global-effect-state';
import { i18nLayersApply } from '@helpers/i18n/i18n';
import type {
  Character,
  Combatant,
  EdictId,
  ElementResistanceBlock,
  EquipmentContent,
  EquipmentId,
  EquipmentSkillId,
  GameState,
  JobId,
  MonsterContent,
  MonsterId,
  SkillTreeNodeId,
  StatusEffectId,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  buildCharacter,
  buildCombat,
  buildEquipmentItem,
  buildTestCombatant,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { i18nLanguageLayer, i18nResetToEnglish } from '@/testing/i18n';
import { abilityJobContent, buildAbilityHero } from '@/testing/job-ability';
import { buildEffectNode, heroLearning } from '@/testing/skill-tree';

const rangerId = 'ranger' as JobId;
const bowId = 'bow' as EquipmentId;
const attackId = 'attack' as EquipmentSkillId;
const snipeId = 'snipe' as EquipmentSkillId;
const snipeNodeId = 'snipe-node' as SkillTreeNodeId;
const citizenId = 'larsian-citizen' as MonsterId;
const guardId = 'larsian-guard' as MonsterId;

const citizen = ensureMonster({ id: citizenId, name: 'Larsian Citizen' });
const guard = ensureMonster({ id: guardId, name: 'Larsian Guard' });

function seedRanger(bow: Partial<EquipmentContent> = {}): void {
  seedContent([
    ensureJob({
      id: rangerId,
      name: 'Ranger',
      equippableTypes: ['Bow'],
    }),
    ensureSkillTreeNode({
      id: snipeNodeId,
      name: 'Ranger: Snipe',
      jobId: rangerId,
      default: true,
      effects: [{ kind: 'GrantSkill', skillId: snipeId }],
    }),
    ensureSkill({ id: attackId, name: 'Attack' }),
    ensureSkill({ id: snipeId, name: 'Snipe', requiredWeaponTypes: ['Bow'] }),
    ensureEquipment({ id: bowId, name: 'Bow', type: 'Bow', ...bow }),
    citizen,
    guard,
  ]);
}

function ranger(overrides: Partial<Character> = {}): Character {
  return buildCharacter({ jobId: rangerId, ...overrides });
}

function withBow(): Partial<Character> {
  return {
    equipment: { ...defaultEquipment(), Weapon: buildEquipmentItem(bowId) },
  };
}

function withEffects(edit: (sums: GameState['globalEffectSums']) => void) {
  seedGamestate((state) => edit(state.globalEffectSums));
}

beforeEach(() => {
  seedRanger();
  seedGamestate();
});

describe('combatantFromCharacter', () => {
  it('fights as a hero with the characters job, level and pools', () => {
    const character = ranger({ level: 4, hp: 6, ep: 3 });

    expect(combatantFromCharacter(character)).toMatchObject({
      id: character.id,
      isEnemy: false,
      jobId: rangerId,
      level: 4,
      hp: 6,
      ep: 3,
      totalStats: character.stats,
    });
  });

  it('only gets a weapon-gated skill while the required weapon is equipped, keeping it as blocked otherwise', () => {
    const unarmed = combatantFromCharacter(ranger());
    const armed = combatantFromCharacter(ranger(withBow()));

    expect(unarmed.skillIds).toEqual([attackId]);
    expect(unarmed.weaponBlockedSkills?.map((skill) => skill.id)).toEqual([
      snipeId,
    ]);
    expect(sortBy(armed.skillIds)).toEqual([attackId, snipeId]);
    expect(armed.weaponBlockedSkills).toEqual([]);
  });

  it("carries equipped gear's combat stats and skill stat bonuses", () => {
    seedRanger({
      combatStats: { ...defaultCombatStats(), damageReflectPercent: 10 },
      skillStatBonuses: [
        { skillFamily: 'Fireball', stat: 'Vitality', value: 2 },
      ],
    });

    const combatant = combatantFromCharacter(ranger(withBow()));

    expect(combatant.combatStats.damageReflectPercent).toBe(10);
    expect(combatant.skillStatBonuses).toEqual([
      { skillFamily: 'Fireball', stat: 'Vitality', value: 2 },
    ]);
  });

  it('applies active stat buffs, topping up current hp/ep by Health/Energy gains', () => {
    withEffects((sums) => {
      sums.stats = { ...defaultStats(), Strength: 5, Health: 25, Energy: 25 };
      sums.xpGainMultiplierBonus = 0.1;
    });
    const character = ranger({ hp: 6, ep: 4 });

    const combatant = combatantFromCharacter(character);

    expect(combatant.statBoosts).toEqual({
      ...defaultStats(),
      Strength: 5,
      Health: 25,
      Energy: 25,
    });
    expect(combatant.totalStats.Strength).toBe(character.stats.Strength + 5);
    expect(combatant.totalStats.Health).toBe(character.stats.Health + 25);
    expect(combatant.hp).toBe(6 + 25);
    expect(combatant.ep).toBe(4 + 25);
  });

  it('applies active combat-stat and debuff-resistance buffs', () => {
    withEffects((sums) => {
      sums.combatStats.reviveChance = 2;
      sums.debuffResistanceTags.Accuracy = 5;
      sums.debuffResistanceFlat = 3;
    });

    const combatant = combatantFromCharacter(ranger());

    expect(combatant.combatStats.reviveChance).toBe(2);
    expect(combatant.tagResistance.Accuracy).toBe(5 + 3);
    expect(combatant.tagResistance.Stun).toBe(3);
  });

  it('adds Monster Research ranks to debuff effects for its debuff potency', () => {
    const potency = buildEffectNode('potency', [
      { kind: 'DebuffPotency', chance: 1, duration: 1 },
    ]);
    seedContent([
      ...abilityJobContent('Delver', [['DebuffPotency', 1, 2]]),
      potency,
    ]);
    const delver = heroLearning(buildAbilityHero('Delver', 1), potency);

    expect(combatantFromCharacter(delver).debuffPotency).toEqual({
      chance: 1 + 2 * DEBUFF_POTENCY_PER_RANK.chance,
      duration: 1 + 2 * DEBUFF_POTENCY_PER_RANK.duration,
    });
  });
});

describe('combatantIndexLabel', () => {
  it('rolls over from Z to AA', () => {
    expect([0, 25, 26, 27, 51, 52].map(combatantIndexLabel)).toEqual([
      'A',
      'Z',
      'AA',
      'AB',
      'AZ',
      'BA',
    ]);
  });
});

describe('combatantFromMonster', () => {
  const hawk = (skills: MonsterContent['skills'] = []) =>
    ensureMonster({
      id: 'hawk' as MonsterId,
      name: 'Hawk',
      targetting: [{ type: 'Random', jobId: rangerId }, { type: 'Random' }],
      skills,
    });

  it('fights as an enemy with its targetting, ignoring weapon gates and hero buffs', () => {
    withEffects((sums) => (sums.stats.Strength = 5));

    const monster = hawk([ensureMonsterSkill({ skillId: snipeId })]);

    const combatant = combatantFromMonster(monster, 7, 2);

    expect(combatant).toMatchObject({
      isEnemy: true,
      monsterId: 'hawk',
      name: 'Hawk Lv. 7 [C]',
      level: 7,
      skillIds: [snipeId],
      statBoosts: defaultStats(),
      targetting: monster.targetting,
    });
    expect(monster.targetting[0]).toEqual({ type: 'Random', jobId: rangerId });
  });

  it('only carries skills whose level range covers the monster level, with their weights', () => {
    const monster = hawk([
      ensureMonsterSkill({ skillId: attackId, weight: 5 }),
      ensureMonsterSkill({ skillId: snipeId, minLevel: 30, weight: 3 }),
    ]);

    expect(combatantFromMonster(monster, 29, 0)).toMatchObject({
      skillIds: [attackId],
      skillWeights: { [attackId]: 5 },
    });
    expect(combatantFromMonster(monster, 30, 0)).toMatchObject({
      skillIds: [attackId, snipeId],
      skillWeights: { [attackId]: 5, [snipeId]: 3 },
    });
  });

  it('carries its elemental resistances, clamped to the cap', () => {
    const monster = ensureMonster({
      id: 'demon' as MonsterId,
      elementalResistances: {
        ...defaultResistances(),
        Fire: 120,
        Water: -25,
        Physical: 30,
      },
    });

    expect(combatantFromMonster(monster, 1, 0).resistance).toEqual({
      ...defaultResistances(),
      Fire: 100,
      Water: -25,
      Physical: 30,
    });
  });

  describe('with an enemy stat edict', () => {
    const fury = ensureEdict({
      id: 'fury' as EdictId,
      name: 'Fury',
      effects: [{ effectType: 'EnemyStatPercent', value: 25 }],
    });
    const brute = ensureMonster({
      id: 'brute' as MonsterId,
      baseStats: { ...defaultStats(), Strength: 8 },
    });

    function seedFury(active: boolean): void {
      seedContent([fury]);
      seedGamestate((state) => {
        state.edicts = active ? [fury.id] : [];
        recomputeGlobalEffectSums(state);
      });
    }

    it('scales enemies but not monsters fighting for the player', () => {
      seedFury(true);

      expect(combatantFromMonster(brute, 1, 0).baseStats.Strength).toBe(10);
      expect(combatantFromMonster(brute, 1, 0, false).baseStats.Strength).toBe(
        8,
      );
    });

    it('leaves stats untouched, zeros included, with no edicts', () => {
      seedFury(false);

      expect(combatantFromMonster(brute, 1, 0).baseStats).toEqual({
        ...defaultStats(),
        Strength: 8,
      });
    });
  });

  it('layers its debuff resistances over the defaults', () => {
    const monster = ensureMonster({
      id: 'fel' as MonsterId,
      debuffResistances: { Stun: 100 },
    });

    expect(combatantFromMonster(monster, 1, 0).tagResistance).toEqual({
      ...defaultTagResistances(),
      Stun: 100,
    });
  });
});

describe('combatantsFromTownGuardians', () => {
  it('spawns allied combatants per quantity, lettered across entries, skipping missing monsters', () => {
    const combatants = combatantsFromTownGuardians(
      [
        { monsterId: citizenId, quantity: 2 },
        { monsterId: 'gone' as MonsterId, quantity: 4 },
        { monsterId: guardId, quantity: 2 },
      ],
      25,
    );

    expect(combatants.map((c) => c.name)).toEqual([
      'Larsian Citizen Lv. 25 [A]',
      'Larsian Citizen Lv. 25 [B]',
      'Larsian Guard Lv. 25 [C]',
      'Larsian Guard Lv. 25 [D]',
    ]);
    expect(combatants.every((c) => !c.isEnemy && c.level === 25)).toBe(true);
  });
});

describe('combatCreateForEncounter', () => {
  it('builds a fresh combat with the party as heroes and the monsters as guardians', () => {
    const party = [ranger({ name: 'Ada' }), ranger({ name: 'Bo' })];

    const combat = combatCreateForEncounter(
      party,
      [citizen, guard],
      12,
      'Field Ruins',
    );

    expect(combat).toMatchObject({
      locationName: 'Field Ruins',
      rounds: 0,
      helpers: [],
    });
    expect(combat.heroes.map((hero) => hero.name)).toEqual(['Ada', 'Bo']);
    expect(combat.guardians.map((guardian) => guardian.name)).toEqual([
      'Larsian Citizen Lv. 12 [A]',
      'Larsian Guard Lv. 12 [B]',
    ]);
  });

  it("starts guardians with their starting status effects, running each one's onApply", () => {
    const steeled = ensureStatusEffect({
      id: 'steeled' as StatusEffectId,
      name: 'Steeled',
      effectType: 'Buff',
      onApply: [
        { type: 'AddCombatStatNumber', combatStat: 'missChance', value: 30 },
      ],
    });
    seedContent([steeled]);
    const chest = ensureMonster({
      id: 'chest' as MonsterId,
      startingStatusEffects: [
        { statusEffectId: steeled.id, duration: 3 },
        { statusEffectId: 'gone' as StatusEffectId, duration: 2 },
      ],
    });

    const [guardian] = combatCreateForEncounter([], [chest], 1).guardians;

    expect(
      guardian.statusEffects.map(({ id, duration }) => ({ id, duration })),
    ).toEqual([{ id: steeled.id, duration: 3 }]);
    expect(guardian.combatStats.missChance).toBe(30);
  });

  it('speeds up monsters by their level lead over the party average', () => {
    const lynx = ensureMonster({
      id: 'lynx' as MonsterId,
      baseStats: { ...defaultStats(), Agility: 20 },
    });
    const party = [ranger({ level: 8 }), ranger({ level: 12 })];

    const [even] = combatCreateForEncounter(party, [lynx], 10).guardians;
    const [ahead] = combatCreateForEncounter(party, [lynx], 13).guardians;

    expect(even.statBoosts.Agility).toBe(0);
    expect(ahead.statBoosts.Agility).toBeCloseTo(
      ahead.baseStats.Agility * 3 * MONSTER_INITIATIVE_PERCENT_PER_LEVEL * 0.01,
    );
  });
});

describe('combatantDisplayName', () => {
  afterEach(() => i18nResetToEnglish());
  const goblin = ensureMonster({ id: 'goblin' as MonsterId, name: 'Goblin' });

  it('rebuilds a monster name in the current language', () => {
    seedContent([goblin]);
    i18nLayersApply([
      i18nLanguageLayer({
        ui: {
          'combat.combatantName': '{{ name }} niv. {{ level }} [{{ index }}]',
        },
        content: { monster: { Goblin: { name: 'Gobelin' } } },
      }),
    ]);

    const combatant = {
      name: 'Goblin Lv. 3 [B]',
      monsterId: 'goblin',
      level: 3,
      indexLabel: 'B',
    } as Combatant;
    expect(combatantDisplayName(combatant)).toBe('Gobelin niv. 3 [B]');
  });

  it('keeps the stored name for heroes and older saves', () => {
    seedContent([goblin]);
    const legacy = {
      name: 'Goblin Lv. 3 [B]',
      monsterId: 'goblin',
      level: 3,
    } as Combatant;

    expect(combatantDisplayName(legacy)).toBe('Goblin Lv. 3 [B]');
    expect(combatantDisplayName({ name: 'Ana', level: 1 } as Combatant)).toBe(
      'Ana',
    );
  });
});

describe('backfillCombatResistances', () => {
  it('adds a neutral Physical resistance to combatants saved mid-fight', () => {
    const legacy = buildTestCombatant({
      resistance: { Fire: 20 } as ElementResistanceBlock,
    });
    const combat = buildCombat({ heroes: [legacy], guardians: [legacy] });

    backfillCombatResistances(combat);

    expect(combat.heroes[0].resistance).toEqual({
      ...defaultResistances(),
      Fire: 20,
    });
  });
});
