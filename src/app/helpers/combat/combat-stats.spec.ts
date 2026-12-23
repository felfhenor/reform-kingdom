import {
  combatCombatantSkillEpCost,
  combatStatsForCharacter,
} from '@helpers/combat/combat-stats';
import { ensureEquipment } from '@helpers/content/ensure-item';
import { ensureTrainerTeaching } from '@helpers/content/ensure-trainer';
import { defaultCombatStats } from '@helpers/defaults';
import type {
  Combatant,
  EquipmentId,
  JobId,
  TrainerTeachingId,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import {
  buildCharacter,
  buildEquipmentItem,
  buildEquipmentSkill,
  buildTestCombatant,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { abilityJobContent, buildAbilityHero } from '@/testing/job-ability';

const warrior = 'warrior' as JobId;
const ranger = 'ranger' as JobId;

const reflectTeaching = ensureTrainerTeaching({
  id: 'reflect' as TrainerTeachingId,
  effects: [{ kind: 'CombatStat', stat: 'damageReflectPercent', value: 1 }],
});
const reflectiveSword = ensureEquipment({
  id: 'sword' as EquipmentId,
  type: 'Sword',
  combatStats: { ...defaultCombatStats(), damageReflectPercent: 10 },
});

describe('combatStatsForCharacter', () => {
  it('adds teaching bonuses learned under any job, and equipped gear bonuses', () => {
    seedContent([reflectTeaching, reflectiveSword]);
    const base = defaultCombatStats().damageReflectPercent;

    for (const jobId of [warrior, ranger]) {
      expect(
        combatStatsForCharacter(
          buildCharacter({
            jobId: warrior,
            teachings: { [jobId]: [reflectTeaching.id] },
          }),
        ).damageReflectPercent,
      ).toBe(base + 1);
    }

    const armed = buildCharacter();
    armed.equipment.Weapon = buildEquipmentItem(reflectiveSword.id);
    expect(combatStatsForCharacter(armed).damageReflectPercent).toBe(base + 10);
  });

  it("adds the hero's own Follow-up and Cover ranks", () => {
    seedContent(
      abilityJobContent('Guard', [
        ['SkillRepeatChance', 20, 5],
        ['CoverThreshold', 30, 5],
      ]),
    );

    expect(combatStatsForCharacter(buildAbilityHero('Guard', 25))).toEqual({
      ...defaultCombatStats(),
      skillStrikeAgainChance: 5,
    });
    expect(
      combatStatsForCharacter(buildAbilityHero('Guard', 30)),
    ).toMatchObject({ skillStrikeAgainChance: 5, coverThreshold: 5 });
  });
});

describe('combatCombatantSkillEpCost', () => {
  const withIncrease = (epCostIncreasePercent: number): Combatant =>
    buildTestCombatant({
      combatStats: { ...defaultCombatStats(), epCostIncreasePercent },
    });

  it('scales the cost by the increase, rounding up', () => {
    expect(
      combatCombatantSkillEpCost(
        withIncrease(0),
        buildEquipmentSkill({ epCost: 10 }),
      ),
    ).toBe(10);
    expect(
      combatCombatantSkillEpCost(
        withIncrease(50),
        buildEquipmentSkill({ epCost: 10 }),
      ),
    ).toBe(15);
    expect(
      combatCombatantSkillEpCost(
        withIncrease(50),
        buildEquipmentSkill({ epCost: 5 }),
      ),
    ).toBe(8);
    expect(
      combatCombatantSkillEpCost(
        withIncrease(20),
        buildEquipmentSkill({ epCost: 5 }),
      ),
    ).toBe(6);
  });

  it('is free, never a refund, when the discount passes 100%', () => {
    expect(
      combatCombatantSkillEpCost(
        withIncrease(-150),
        buildEquipmentSkill({ epCost: 10 }),
      ),
    ).toBe(0);
  });

  it('falls back to the base cost for combatants saved without the stat', () => {
    const legacy = buildTestCombatant();
    delete (legacy.combatStats as Partial<typeof legacy.combatStats>)
      .epCostIncreasePercent;
    const skill = buildEquipmentSkill({ epCost: 10 });
    expect(combatCombatantSkillEpCost(legacy, skill)).toBe(10);
  });
});
