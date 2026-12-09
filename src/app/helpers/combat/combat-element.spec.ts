import {
  combatantResistance,
  combatTechniqueElements,
  elementalBoonMultiplier,
  elementalDamageMultiplier,
  elementalDamageText,
  elementalKindLabel,
  elementalResistanceClamp,
  elementalResistMultiplier,
  elementsLabel,
} from '@helpers/combat/combat-element';
import {
  ELEMENT_RESISTANCE_MAX,
  ELEMENT_RESISTANCE_MIN,
  PHYSICAL_RESISTANCE_HERO_MAX,
} from '@helpers/config';
import { defaultResistances } from '@helpers/defaults';
import { i18nLayersApply } from '@helpers/i18n/i18n';
import type { ElementResistanceBlock, JobId } from '@interfaces';
import { afterEach, describe, expect, it } from 'vitest';

import { i18nLanguageLayer, i18nResetToEnglish } from '@/testing/i18n';

function block(
  overrides: Partial<ElementResistanceBlock> = {},
): ElementResistanceBlock {
  return { ...defaultResistances(), ...overrides };
}

describe('elementalResistanceClamp', () => {
  it('clamps resistance to the configured min and max, leaving in-range values alone', () => {
    const inRange = (ELEMENT_RESISTANCE_MIN + ELEMENT_RESISTANCE_MAX) / 2 + 1;

    expect(
      elementalResistanceClamp(
        block({
          Fire: ELEMENT_RESISTANCE_MAX + 20,
          Water: ELEMENT_RESISTANCE_MIN - 50,
          Earth: inRange,
          Physical: ELEMENT_RESISTANCE_MAX + 20,
        }),
      ),
    ).toEqual(
      block({
        Fire: ELEMENT_RESISTANCE_MAX,
        Water: ELEMENT_RESISTANCE_MIN,
        Earth: inRange,
        Physical: ELEMENT_RESISTANCE_MAX,
      }),
    );
  });
});

describe('combatantResistance', () => {
  const hero = 'Warrior' as JobId;
  it.each([
    ['caps a hero', 'Physical', 120, hero, PHYSICAL_RESISTANCE_HERO_MAX],
    [
      'clamps a monster only to the max',
      'Physical',
      120,
      undefined,
      ELEMENT_RESISTANCE_MAX,
    ],
    ['skips the hero cap for elements', 'Fire', 90, hero, 90],
    ['clamps to the min', 'Physical', -200, hero, ELEMENT_RESISTANCE_MIN],
  ] as const)('%s', (_, element, value, jobId, expected) => {
    const target = { resistance: block({ [element]: value }), jobId };
    expect(combatantResistance(target, element)).toBe(expected);
  });
});

describe('combatTechniqueElements', () => {
  it("prefers the technique's own elements over gear", () => {
    expect(
      combatTechniqueElements(
        { gearElements: ['Water'] },
        { elements: ['Fire'] },
      ),
    ).toEqual(['Fire']);
  });

  it('falls back to gear elements for a non-elemental technique', () => {
    expect(
      combatTechniqueElements(
        { gearElements: ['Water', 'Air'] },
        { elements: [] },
      ),
    ).toEqual(['Water', 'Air']);
  });
});

describe('elemental multipliers', () => {
  const attacker = { affinity: block({ Fire: 20 }) };
  const target = { resistance: block({ Fire: 50, Water: -50, Physical: 25 }) };

  it('applies only Physical resistance to non-elemental hits, with no boon', () => {
    expect(elementalDamageMultiplier(attacker, target, [])).toBe(0.75);
    expect(elementalResistMultiplier(target, [])).toBe(0.75);
    expect(elementalBoonMultiplier(attacker, [])).toBe(1);
  });

  it('ignores Physical resistance on an elemental hit', () => {
    expect(elementalResistMultiplier(target, ['Air'])).toBe(1);
  });

  it('combines boon and resistance multiplicatively per element', () => {
    expect(elementalDamageMultiplier(attacker, target, ['Fire'])).toBeCloseTo(
      1.2 * 0.5,
    );
  });

  it('amplifies damage against a weakness', () => {
    expect(elementalResistMultiplier(target, ['Water'])).toBe(1.5);
  });

  it('averages across every applied element', () => {
    expect(
      elementalDamageMultiplier(attacker, target, ['Fire', 'Water']),
    ).toBeCloseTo((1.2 * 0.5 + 1 * 1.5) / 2);
  });
});

describe('elementsLabel', () => {
  it('names a pair or all four in any order, and lists other mixes', () => {
    expect(elementsLabel(['Water', 'Earth'])).toBe('Mud');
    expect(elementsLabel(['Air', 'Fire', 'Water', 'Earth'])).toBe('Holy');
    expect(elementsLabel(['Fire', 'Earth', 'Air'])).toBe('Fire/Earth/Air');
    expect(elementsLabel(['Fire'])).toBe('Fire');
  });
});

describe('elementalDamageText', () => {
  it('names the element(s), or falls back to plain damage', () => {
    expect(elementalDamageText(12, ['Fire'])).toBe('12 Fire damage');
    expect(elementalDamageText(12, ['Fire', 'Water'])).toBe('12 Steam damage');
    expect(elementalDamageText(0, [])).toBe('0 damage');
    expect(elementalDamageText(2991, [])).toBe('2,991 damage');
  });
});

describe('elementalKindLabel', () => {
  afterEach(() => i18nResetToEnglish());

  it('lets the language reorder and translate both parts, or show the kind alone', () => {
    i18nLayersApply([
      i18nLanguageLayer({
        ui: {
          'skill.kindWithElements': '{{ kind }} de {{ elements }}',
          'enum.element.Air': 'air',
          'enum.skillTechniqueKind.Debuff': 'Affaiblissement',
        },
      }),
    ]);

    expect(elementalKindLabel('Debuff', ['Air'])).toBe(
      'Affaiblissement de air',
    );
    expect(elementalKindLabel('Debuff', [])).toBe('Affaiblissement');
  });
});
