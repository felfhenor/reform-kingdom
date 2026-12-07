import { ensureStats } from '@helpers/content/ensure-helpers-stats';
import {
  ensureEquipmentSkillTechnique,
  ensureSkill,
} from '@helpers/content/ensure-skill';
import {
  mergeGrantedSkills,
  skillEpCost,
  skillFamilyText,
  skillIsUsableWithEquippedWeapons,
  skillTechniqueGeneratedElements,
  skillTechniqueStatScaling,
  skillTechniqueWithStatBonuses,
} from '@helpers/hero/skill';
import { i18nLayersApply } from '@helpers/i18n/i18n';
import type {
  EquipmentItemType,
  EquipmentSkillContentTechnique,
  EquipmentSkillId,
  SkillStatBonus,
  StatBlock,
} from '@interfaces';
import { afterEach, describe, expect, it } from 'vitest';

import { buildEquipmentSkill } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { i18nLanguageLayer, i18nResetToEnglish } from '@/testing/i18n';

function namedSkill(name: string) {
  return ensureSkill({ id: name as EquipmentSkillId, name });
}

function buildTechnique(
  damageScaling: Partial<StatBlock>,
  overrides: Partial<EquipmentSkillContentTechnique> = {},
): EquipmentSkillContentTechnique {
  return ensureEquipmentSkillTechnique({
    ...overrides,
    damageScaling: ensureStats(damageScaling),
  });
}

describe('skillEpCost', () => {
  it('adds the mods epCost boost on top of the base epCost', () => {
    const skill = buildEquipmentSkill({ epCost: 5, mods: { epCost: 3 } });
    expect(skillEpCost(skill)).toBe(8);
  });
});

describe('skillIsUsableWithEquippedWeapons', () => {
  it.each<
    [
      string,
      {
        required: EquipmentItemType[];
        equipped: EquipmentItemType[];
        usable: boolean;
      },
    ]
  >([
    [
      'is usable when the skill has no weapon requirement',
      { required: [], equipped: [], usable: true },
    ],
    [
      'is usable when one of the equipped weapon types matches',
      { required: ['Bow'], equipped: ['Sword', 'Bow'], usable: true },
    ],
    [
      'is not usable when none of the equipped weapon types match',
      { required: ['Bow'], equipped: ['Sword'], usable: false },
    ],
  ])('%s', (_title, { required, equipped, usable }) => {
    const skill = buildEquipmentSkill({ requiredWeaponTypes: required });
    expect(skillIsUsableWithEquippedWeapons(skill, equipped)).toBe(usable);
  });
});

describe('mergeGrantedSkills', () => {
  it.each([
    [
      'appends a granted skill the hero does not already know',
      {
        known: ['Attack'],
        granted: ['Starshine II'],
        merged: ['Attack', 'Starshine II'],
      },
    ],
    [
      'upgrades a known lower-tier skill of the same family in place',
      {
        known: ['Starshine I'],
        granted: ['Starshine II'],
        merged: ['Starshine II'],
      },
    ],
  ])('%s', (_title, { known, granted, merged }) => {
    expect(
      mergeGrantedSkills(known.map(namedSkill), granted.map(namedSkill)),
    ).toEqual(merged.map(namedSkill));
  });

  it('ignores a granted skill when a same-or-higher tier is already known', () => {
    const starshine2 = namedSkill('Starshine II');
    const starshine1 = namedSkill('Starshine I');

    expect(mergeGrantedSkills([starshine2], [starshine1])).toEqual([
      starshine2,
    ]);
    expect(
      mergeGrantedSkills(
        [starshine2],
        [{ ...starshine2, id: 'starshine-2-gear' as EquipmentSkillId }],
      ),
    ).toEqual([starshine2]);
  });
});

describe('skillTechniqueStatScaling', () => {
  it.each([
    [
      'returns multiple entries in StatOrder for a technique scaling from several stats',
      {
        scaling: { Vitality: 0.5, Intelligence: 1 },
        expected: [
          { stat: 'Intelligence', multiplier: 1 },
          { stat: 'Vitality', multiplier: 0.5 },
        ],
      },
    ],
    [
      'omits stats with a zero multiplier',
      {
        scaling: { Strength: 1, Intelligence: 0 },
        expected: [{ stat: 'Strength', multiplier: 1 }],
      },
    ],
  ])('%s', (_title, { scaling, expected }) => {
    expect(skillTechniqueStatScaling(buildTechnique(scaling))).toEqual(
      expected,
    );
  });
});

describe('skillTechniqueWithStatBonuses', () => {
  const fireball = buildEquipmentSkill({ family: 'Fireball' });

  it('adds the bonus onto the matching stat of a scaling technique', () => {
    const technique = buildTechnique({ Intelligence: 0.85 });

    const scaled = skillTechniqueWithStatBonuses(fireball, technique, [
      { skillFamily: 'Fireball', stat: 'Vitality', value: 2 },
      { skillFamily: 'Fireball', stat: 'Intelligence', value: 0.15 },
    ]);

    expect(scaled.damageScaling.Vitality).toBe(2);
    expect(scaled.damageScaling.Intelligence).toBeCloseTo(1);
  });

  it('does not mutate the source technique', () => {
    const technique = buildTechnique({ Intelligence: 0.85 });

    skillTechniqueWithStatBonuses(fireball, technique, [
      { skillFamily: 'Fireball', stat: 'Vitality', value: 2 },
    ]);

    expect(technique.damageScaling.Vitality).toBe(0);
  });

  it.each<
    [
      string,
      { technique: EquipmentSkillContentTechnique; bonus: SkillStatBonus },
    ]
  >([
    [
      'ignores bonuses for other skill families',
      {
        technique: buildTechnique({ Intelligence: 0.85 }),
        bonus: { skillFamily: 'Snipe', stat: 'Agility', value: 0.5 },
      },
    ],
    [
      'leaves techniques with no stat scaling untouched',
      {
        technique: buildTechnique({}, { attributes: ['Buff'] }),
        bonus: { skillFamily: 'Fireball', stat: 'Vitality', value: 2 },
      },
    ],
  ])('%s', (_title, { technique, bonus }) => {
    expect(skillTechniqueWithStatBonuses(fireball, technique, [bonus])).toBe(
      technique,
    );
  });

  it('never drops a stat below zero scaling', () => {
    const technique = buildTechnique({ Intelligence: 0.5 });

    const scaled = skillTechniqueWithStatBonuses(fireball, technique, [
      { skillFamily: 'Fireball', stat: 'Intelligence', value: -2 },
    ]);

    expect(scaled.damageScaling.Intelligence).toBe(0);
  });
});

describe('skillTechniqueGeneratedElements', () => {
  const technique = (elements: EquipmentSkillContentTechnique['elements']) =>
    ensureEquipmentSkillTechnique({ elements });

  it('credits each element once, to the first technique carrying it', () => {
    const skill = buildEquipmentSkill({
      techniques: [technique(['Earth', 'Air']), technique(['Air', 'Fire'])],
    });

    expect(skillTechniqueGeneratedElements(skill)).toEqual([
      ['Earth', 'Air'],
      ['Fire'],
    ]);
  });

  it('generates nothing for a skill that pays element costs', () => {
    const skill = buildEquipmentSkill({
      techniques: [technique(['Fire'])],
      elementCosts: { Fire: 2, Water: 0, Earth: 0, Air: 0 },
    });

    expect(skillTechniqueGeneratedElements(skill)).toEqual([[]]);
  });
});

describe('skillFamilyText', () => {
  afterEach(() => i18nResetToEnglish());

  it('translates the family through a skill in it, else keeps it', () => {
    seedContent([
      ensureSkill({
        id: 'cure-2' as EquipmentSkillId,
        name: 'Cure II',
        family: 'Cure',
      }),
    ]);
    expect(skillFamilyText('Cure')).toBe('Cure');

    i18nLayersApply([
      i18nLanguageLayer({
        content: { skill: { 'Cure II': { family: 'Soin' } } },
      }),
    ]);
    expect(skillFamilyText('Cure')).toBe('Soin');
    expect(skillFamilyText('Smite')).toBe('Smite');
  });
});
