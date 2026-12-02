import {
  combatTechniqueElements,
  elementalBoonFloor,
  elementalBoonMultiplier,
  elementalDamageMultiplier,
  elementalDamageText,
  elementalKindLabel,
  elementalResistanceClamp,
  elementalResistMultiplier,
  elementsLabel,
} from '@helpers/combat/combat-element';
import { defaultAffinities } from '@helpers/defaults';
import { i18nLayersApply } from '@helpers/i18n/i18n';
import type { ElementBlock } from '@interfaces';
import { afterEach, describe, expect, it } from 'vitest';

import { i18nLanguageLayer, i18nResetToEnglish } from '@/testing/i18n';

function block(overrides: Partial<ElementBlock> = {}): ElementBlock {
  return { ...defaultAffinities(), ...overrides };
}

describe('elementalResistanceClamp / elementalBoonFloor', () => {
  it('clamps resistance to [-100, 100]', () => {
    expect(
      elementalResistanceClamp(block({ Fire: 120, Water: -150, Earth: 30 })),
    ).toEqual(block({ Fire: 100, Water: -100, Earth: 30 }));
  });

  it('floors boons at 0', () => {
    expect(elementalBoonFloor(block({ Fire: -10, Air: 20 }))).toEqual(
      block({ Air: 20 }),
    );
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

  it('is empty when neither the technique nor gear has an element (e.g. a pre-feature save)', () => {
    expect(combatTechniqueElements({}, { elements: [] })).toEqual([]);
  });
});

describe('elemental multipliers', () => {
  const attacker = { affinity: block({ Fire: 20 }) };
  const target = { resistance: block({ Fire: 50, Water: -50 }) };

  it('is a no-op for non-elemental hits', () => {
    expect(elementalDamageMultiplier(attacker, target, [])).toBe(1);
    expect(elementalResistMultiplier(target, [])).toBe(1);
    expect(elementalBoonMultiplier(attacker, [])).toBe(1);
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

  it('prefixes the elements in English', () => {
    expect(elementalKindLabel('Damage', ['Fire'])).toBe('Fire Damage');
    expect(elementalKindLabel('Debuff', [])).toBe('Debuff');
  });

  it('lets the language reorder and translate both parts', () => {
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
  });
});
