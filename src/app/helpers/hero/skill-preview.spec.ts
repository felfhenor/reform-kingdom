import { ensureEquipmentSkillTechnique } from '@helpers/content/ensure-skill';
import { ensureStatusEffect } from '@helpers/content/ensure-statuseffect';
import { defaultAffinities, defaultStats } from '@helpers/defaults';
import {
  skillDescriptionWithPreview,
  skillRequiredWeaponTypesLabel,
  skillTechniqueKind,
  skillTechniquePreviews,
  skillTechniquePreviewValue,
  skillTechniqueTargeting,
} from '@helpers/hero/skill-preview';
import type {
  Combatant,
  EquipmentSkillContent,
  EquipmentSkillContentTechnique,
  StatBlock,
  StatusEffectId,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import { buildEquipmentSkill, buildTestCombatant } from '@/testing/builders';
import { seedContent } from '@/testing/content';

// Fixed hp and zeroed stats so previewed numbers come only from each test's own setup.
function buildCombatant(overrides: Partial<Combatant> = {}): Combatant {
  return buildTestCombatant({ name: 'Test Combatant', ...overrides });
}

function buildSkill(
  overrides: Partial<EquipmentSkillContent> = {},
): EquipmentSkillContent {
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

describe('skillTechniquePreviewValue', () => {
  it('sums each scaled stat using the same formula as live combat', () => {
    const combatant = buildCombatant({
      totalStats: {
        ...defaultStats(),
        Health: 100,
        Intelligence: 100,
        Vitality: 40,
      },
    });
    const skill = buildSkill();
    const technique = buildTechnique({
      damageScaling: { ...defaultStats(), Intelligence: 0.5, Vitality: 0.25 },
    });

    // Intelligence(100)*0.5 = 50; Vitality(40)*0.25 = 10.
    expect(skillTechniquePreviewValue(combatant, skill, technique)).toBe(60);
  });

  it('applies the attacker boon for the element the hit will carry', () => {
    const combatant = buildCombatant({
      totalStats: { ...defaultStats(), Health: 100, Strength: 100 },
      affinity: { ...defaultAffinities(), Fire: 20 },
      gearElements: ['Fire'],
    });
    const technique = buildTechnique({
      damageScaling: { ...defaultStats(), Strength: 1 },
    });

    expect(skillTechniquePreviewValue(combatant, buildSkill(), technique)).toBe(
      120,
    );
    expect(
      skillTechniquePreviews(
        combatant,
        buildSkill({ techniques: [technique] }),
      )[0].elements,
    ).toEqual(['Fire']);
  });

  it('floors a fractional result', () => {
    const combatant = buildCombatant({
      totalStats: { ...defaultStats(), Health: 100, Intelligence: 101 },
    });
    const skill = buildSkill();
    const technique = buildTechnique({
      damageScaling: { ...defaultStats(), Intelligence: 0.5 },
    });

    // 101*0.5 = 50.5 -> floored to 50.
    expect(skillTechniquePreviewValue(combatant, skill, technique)).toBe(50);
  });

  it('returns 0 for a technique with no damage scaling', () => {
    const combatant = buildCombatant();
    const skill = buildSkill();
    const technique = buildTechnique();

    expect(skillTechniquePreviewValue(combatant, skill, technique)).toBe(0);
  });
});

describe('skillDescriptionWithPreview', () => {
  it('substitutes {{ value }} with the previewed amount', () => {
    const combatant = buildCombatant({
      totalStats: { ...defaultStats(), Health: 100, Intelligence: 100 },
    });
    const skill = buildSkill({
      description: 'Heal a living ally for {{ value }} HP.',
      techniques: [
        buildTechnique({
          damageScaling: { ...defaultStats(), Intelligence: 0.5 },
        }),
      ],
    });

    expect(skillDescriptionWithPreview(combatant, skill)).toBe(
      'Heal a living ally for 50 HP.',
    );
  });

  it('leaves a description with no placeholder unchanged', () => {
    const combatant = buildCombatant();
    const skill = buildSkill({
      description: 'Boost the Vitality of an ally!',
      techniques: [buildTechnique({ attributes: ['Buff'] })],
    });

    expect(skillDescriptionWithPreview(combatant, skill)).toBe(
      'Boost the Vitality of an ally!',
    );
  });

  it('returns the raw description when the skill has no techniques', () => {
    const combatant = buildCombatant();
    const skill = buildSkill({ description: 'No effect.', techniques: [] });

    expect(skillDescriptionWithPreview(combatant, skill)).toBe('No effect.');
  });
});

function statBlock(overrides: Partial<StatBlock>): StatBlock {
  return { ...buildTechnique().damageScaling, ...overrides };
}

const leechSkill = buildSkill({
  description: 'Bite an enemy for {{ value }} damage, then heal self.',
  techniques: [
    buildTechnique({ damageScaling: statBlock({ Strength: 1, Agility: 1 }) }),
    buildTechnique({
      attributes: ['BypassDefense', 'NeverMisses', 'HealsTarget'],
      targetType: 'Self',
      targetBehaviors: [{ behavior: 'NotMaxHealth' }],
      damageScaling: statBlock({ Vitality: 0.5 }),
    }),
  ],
});

const leechCombatant = buildCombatant({
  totalStats: {
    ...buildCombatant().totalStats,
    Strength: 20,
    Agility: 10,
    Vitality: 40,
  },
});

describe('skillTechniqueKind', () => {
  it.each([
    [['DamagesTarget', 'Debuff'], 'Damage'],
    [['HealsTarget'], 'Heal'],
    [['DrainsTargetEnergy'], 'Drain'],
    [['ShieldsTarget'], 'Shield'],
    [['Buff'], 'Buff'],
    [['Debuff'], 'Debuff'],
    [[], 'Effect'],
  ] as const)('classifies %j as %s', (attributes, expected) => {
    const technique = buildTechnique({ attributes: [...attributes] });

    expect(skillTechniqueKind(technique)).toBe(expected);
  });

  it('treats a debuff with non-zero scaling as damage, matching combat', () => {
    const technique = buildTechnique({
      attributes: ['Debuff'],
      damageScaling: statBlock({ Resistance: 1 }),
    });

    expect(skillTechniqueKind(technique)).toBe('Damage');
  });
});

describe('skillTechniqueTargeting', () => {
  const skill = buildSkill();

  it('names a single enemy and pluralizes multiples', () => {
    expect(skillTechniqueTargeting(skill, buildTechnique({ targets: 1 }))).toBe(
      '1 enemy',
    );
    expect(skillTechniqueTargeting(skill, buildTechnique({ targets: 3 }))).toBe(
      '3 enemies',
    );
  });

  it('describes self and all-combatant techniques without a count', () => {
    expect(
      skillTechniqueTargeting(skill, buildTechnique({ targetType: 'Self' })),
    ).toBe('self');
    expect(
      skillTechniqueTargeting(
        skill,
        buildTechnique({ targetType: 'All', targets: 25 }),
      ),
    ).toBe('all combatants');
  });

  it('treats a full-party ally technique as all allies', () => {
    expect(
      skillTechniqueTargeting(
        skill,
        buildTechnique({ targetType: 'Allies', targets: 4 }),
      ),
    ).toBe('all allies');
    expect(
      skillTechniqueTargeting(
        skill,
        buildTechnique({ targetType: 'Allies', targets: 2 }),
      ),
    ).toBe('2 allies');
  });
});

describe('skillTechniquePreviews', () => {
  it('shows technique accuracy, but 100 when NeverMisses overrides it', () => {
    const skill = buildSkill({
      techniques: [
        buildTechnique({ accuracy: 70 }),
        buildTechnique({ accuracy: 70, attributes: ['NeverMisses'] }),
      ],
    });

    expect(
      skillTechniquePreviews(buildCombatant(), skill).map((p) => p.accuracy),
    ).toEqual([70, 100]);
  });

  it('lists each technique in order with its own amount, target and scaling', () => {
    const previews = skillTechniquePreviews(leechCombatant, leechSkill);

    expect(previews).toHaveLength(2);
    expect(previews[0]).toMatchObject({
      kind: 'Damage',
      amount: 30,
      targeting: '1 enemy',
      scaling: [
        { stat: 'Strength', multiplier: 1 },
        { stat: 'Agility', multiplier: 1 },
      ],
    });
    expect(previews[1]).toMatchObject({
      kind: 'Heal',
      amount: 20,
      targeting: 'self',
      conditions: ['Only if wounded'],
      scaling: [{ stat: 'Vitality', multiplier: 0.5 }],
    });
  });

  it('resolves status effect names with chance and duration', () => {
    seedContent([
      ensureStatusEffect({ id: 'burning' as StatusEffectId, name: 'Burning' }),
    ]);
    const skill = buildSkill({
      techniques: [
        buildTechnique({
          statusEffects: [
            {
              statusEffectId: 'burning' as StatusEffectId,
              chance: 40,
              duration: 3,
            },
          ],
        }),
      ],
    });

    expect(
      skillTechniquePreviews(buildCombatant(), skill)[0].statusEffects,
    ).toEqual([{ name: 'Burning', chance: 40, duration: 3 }]);
  });

  it('describes target-status conditions by status effect name', () => {
    seedContent([
      ensureStatusEffect({
        id: 'weakspot' as StatusEffectId,
        name: 'Weakspot',
      }),
    ]);
    const skill = buildSkill({
      techniques: [
        buildTechnique({
          attributes: ['Debuff'],
          targetBehaviors: [
            { behavior: 'NotZeroHealth' },
            {
              behavior: 'IfNotStatusEffect',
              statusEffectId: 'weakspot' as StatusEffectId,
            },
          ],
        }),
      ],
    });

    expect(
      skillTechniquePreviews(buildCombatant(), skill)[0].conditions,
    ).toEqual(['Only if it lacks Weakspot']);
  });

  it('reports no amount for a buff technique', () => {
    const skill = buildSkill({
      techniques: [buildTechnique({ attributes: ['Buff'] })],
    });

    expect(skillTechniquePreviews(buildCombatant(), skill)[0]).toMatchObject({
      kind: 'Buff',
      amount: 0,
    });
  });
});

describe('skillDescriptionWithPreview with mixed techniques', () => {
  it('counts a scaled debuff technique as damage', () => {
    const skill = buildSkill({
      description: 'Scream for {{ value }} magical damage.',
      techniques: [
        buildTechnique({
          attributes: ['Debuff'],
          damageScaling: statBlock({ Resistance: 1 }),
        }),
      ],
    });
    const combatant = buildCombatant({
      totalStats: { ...buildCombatant().totalStats, Resistance: 12 },
    });

    expect(skillDescriptionWithPreview(combatant, skill)).toBe(
      'Scream for 12 magical damage.',
    );
  });

  it('uses only the damage total when a skill also heals', () => {
    expect(skillDescriptionWithPreview(leechCombatant, leechSkill)).toBe(
      'Bite an enemy for 30 damage, then heal self.',
    );
  });
});

describe('gear skill stat bonuses', () => {
  const fireball = buildSkill({
    family: 'Fireball',
    techniques: [
      buildTechnique({ damageScaling: statBlock({ Intelligence: 1 }) }),
    ],
  });
  const caster = buildCombatant({
    totalStats: {
      ...buildCombatant().totalStats,
      Intelligence: 100,
      Vitality: 40,
    },
    skillStatBonuses: [{ skillFamily: 'Fireball', stat: 'Vitality', value: 2 }],
  });

  it('folds the bonus into the previewed amount', () => {
    expect(
      skillTechniquePreviewValue(caster, fireball, fireball.techniques[0]),
    ).toBe(180);
  });

  it('lists the bonus stat in the previewed scaling', () => {
    expect(skillTechniquePreviews(caster, fireball)[0].scaling).toEqual([
      { stat: 'Intelligence', multiplier: 1 },
      { stat: 'Vitality', multiplier: 2 },
    ]);
  });
});

describe('skillRequiredWeaponTypesLabel', () => {
  it('lists every required weapon type', () => {
    const skill = buildEquipmentSkill({
      requiredWeaponTypes: ['Bow', 'Dagger'],
    });
    expect(skillRequiredWeaponTypesLabel(skill)).toBe('Bow, Dagger');
  });

  it('is empty for an ungated skill', () => {
    expect(skillRequiredWeaponTypesLabel(buildEquipmentSkill())).toBe('');
  });
});
