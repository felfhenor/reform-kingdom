// @vitest-environment jsdom
import {
  combatantForgetSkills,
  combatApplyBacklash,
  combatApplyHaunted,
  combatBulwarkBearer,
  combatBulwarkShare,
  combatRecordBacklashHealing,
} from '@helpers/combat/combat-curse';
import { ensureStatusEffect } from '@helpers/content/ensure-statuseffect';
import type { Combatant, EquipmentSkillId, StatusEffectId } from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  buildCombat,
  buildEquipmentSkill,
  buildTestCombatant,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';

const monster = buildTestCombatant({ id: 'monster', isEnemy: true });

function hero(id: string, overrides: Partial<Combatant> = {}): Combatant {
  return buildTestCombatant({ id, ...overrides });
}

describe('combatBulwarkBearer', () => {
  const bearer = hero('bearer', { curses: { Bulwark: 30 } });
  const target = hero('target');

  it.each([
    ['steps in for an ally', [target, bearer], target, monster, bearer],
    ['never bears their own hit', [bearer], bearer, monster, undefined],
    [
      'never bears a hit they dealt',
      [target, bearer],
      target,
      bearer,
      undefined,
    ],
    [
      "can't step in while frozen",
      [
        target,
        hero('b', {
          curses: { Bulwark: 30 },
          statusEffectData: { isFrozen: true },
        }),
      ],
      target,
      monster,
      undefined,
    ],
    [
      "can't step in while dead",
      [target, hero('b', { curses: { Bulwark: 30 }, hp: 0 })],
      target,
      monster,
      undefined,
    ],
    ['ignores enemy targets', [bearer], monster, target, undefined],
  ])('%s', (_title, heroes, hit, attacker, expected) => {
    const combat = buildCombat({ heroes });
    expect(combatBulwarkBearer(combat, attacker, hit)).toBe(expected);
  });

  it('takes the curse percent of the damage', () => {
    expect(combatBulwarkShare(bearer, 101)).toBe(30);
  });
});

describe('backlash', () => {
  it('hurts the wearer for a percent of party healing at turn end', () => {
    const wearer = hero('wearer', { curses: { Backlash: 50 } });
    const healed = hero('healed', { hp: 40 });
    const combat = buildCombat({ heroes: [wearer, healed] });

    combatRecordBacklashHealing(combat, healed, {
      hpDelta: -40,
      absorbed: 0,
      died: false,
    });
    combatApplyBacklash(combat, wearer);

    expect(wearer.hp).toBe(80);
    expect(wearer.backlashHealing).toBe(0);
  });

  it('ignores damage and enemy healing', () => {
    const wearer = hero('wearer', { curses: { Backlash: 50 } });
    const combat = buildCombat({ heroes: [wearer] });

    combatRecordBacklashHealing(combat, wearer, {
      hpDelta: 20,
      absorbed: 0,
      died: false,
    });
    combatRecordBacklashHealing(combat, monster, {
      hpDelta: -20,
      absorbed: 0,
      died: false,
    });

    expect(wearer.backlashHealing ?? 0).toBe(0);
  });
});

describe('combatantForgetSkills', () => {
  const fireball = 'fireball' as EquipmentSkillId;
  const heal = 'heal' as EquipmentSkillId;

  it('forgets one non-Attack skill per point', () => {
    const wearer = hero('w', {
      curses: { Forgetful: 1 },
      skillIds: ['Attack' as EquipmentSkillId, fireball, heal],
    });
    combatantForgetSkills(wearer);

    expect(wearer.skillIds).toContain('Attack');
    expect(wearer.skillIds).toHaveLength(2);
  });

  it('can forget a modified skill copy', () => {
    const wearer = hero('w', {
      curses: { Forgetful: 1 },
      skillIds: ['Attack' as EquipmentSkillId],
      skillRefs: [buildEquipmentSkill({ id: fireball })],
    });
    combatantForgetSkills(wearer);

    expect(wearer.skillRefs).toHaveLength(0);
  });

  it("never forgets a hero's only skill", () => {
    const wearer = hero('w', {
      curses: { Forgetful: 3 },
      skillIds: [fireball],
    });
    combatantForgetSkills(wearer);

    expect(wearer.skillIds).toEqual([fireball]);
  });
});

describe('combatApplyHaunted', () => {
  const hex = ensureStatusEffect({
    id: 'hex' as StatusEffectId,
    name: 'Hex',
    effectType: 'Debuff',
  });
  const ward = ensureStatusEffect({
    id: 'ward' as StatusEffectId,
    name: 'Ward',
    effectType: 'Buff',
  });

  beforeEach(() => seedContent([hex, ward]));

  it.each([
    ['gives the wearer a debuff for the curse value in turns', 3, [['hex', 3]]],
    ['leaves an uncursed hero alone', 0, []],
  ])('%s', (_title, haunted, expected) => {
    const wearer = hero('w', { curses: { Haunted: haunted } });
    combatApplyHaunted(buildCombat({ heroes: [wearer] }), wearer);

    expect(
      wearer.statusEffects.map((effect) => [effect.id, effect.duration]),
    ).toEqual(expected);
  });

  it('never picks a post-Fel debuff', () => {
    seedContent([
      ensureStatusEffect({
        id: 'doom' as StatusEffectId,
        name: 'Doom',
        effectType: 'Debuff',
        postFel: true,
      }),
      ward,
    ]);
    const wearer = hero('w', { curses: { Haunted: 3 } });
    combatApplyHaunted(buildCombat({ heroes: [wearer] }), wearer);

    expect(wearer.statusEffects).toEqual([]);
  });
});
