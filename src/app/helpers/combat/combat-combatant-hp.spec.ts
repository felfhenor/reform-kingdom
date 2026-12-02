import type { Combatant, EquipmentSkill } from '@interfaces';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/engine/sfx');

import {
  combatantHealthPercent,
  combatantIsDead,
  combatCombatantTakeDamage,
  combatCombatantTakeEnergyDamage,
} from '@helpers/combat/combat-combatant-hp';
import { combatantDamageEvents } from '@helpers/combat/combat-damage-events';
import { combatEventScopeRun } from '@helpers/combat/combat-event-scope';
import { defaultStats } from '@helpers/defaults';
import { playGameSFX } from '@helpers/engine/sfx';

import { buildTestCombatant } from '@/testing/builders';

function buildCombatant(hp: number, isEnemy = false): Combatant {
  return buildTestCombatant({ isEnemy, hp });
}

describe('combatantIsDead', () => {
  it('is dead at exactly 0 hp', () => {
    expect(combatantIsDead(buildCombatant(0))).toBe(true);
  });

  it('is alive with any hp left', () => {
    expect(combatantIsDead(buildCombatant(1))).toBe(false);
  });
});

describe('combatantHealthPercent', () => {
  it('is current hp as a percent of max', () => {
    expect(
      combatantHealthPercent(
        buildTestCombatant({
          hp: 25,
          totalStats: { ...defaultStats(), Health: 200 },
        }),
      ),
    ).toBe(12.5);
  });

  it('is 0 when max health is 0', () => {
    expect(
      combatantHealthPercent(
        buildTestCombatant({ totalStats: { ...defaultStats(), Health: 0 } }),
      ),
    ).toBe(0);
  });
});

describe('combatCombatantTakeDamage', () => {
  beforeEach(() => {
    combatantDamageEvents.set([]);
    vi.mocked(playGameSFX).mockClear();
  });

  it('clamps hp between 0 and max health', () => {
    const hero = buildCombatant(90);

    combatCombatantTakeDamage(hero, -50);
    expect(hero.hp).toBe(100);

    combatCombatantTakeDamage(hero, 500);
    expect(hero.hp).toBe(0);
  });

  it('drops pending delayed skills only on a killing blow', () => {
    const hero = buildCombatant(50);
    hero.delayedSkills = [{ skill: {} as EquipmentSkill, turnsRemaining: 1 }];

    combatCombatantTakeDamage(hero, 25);
    expect(hero.delayedSkills).toHaveLength(1);

    combatCombatantTakeDamage(hero, 25);
    expect(hero.delayedSkills).toEqual([]);
  });

  it('emits a damage event with the sign flipped for a hero taking damage', () => {
    const hero = buildCombatant(100);

    combatCombatantTakeDamage(hero, 25);

    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: hero.id, amount: -25 },
    ]);
  });

  it('emits a positive amount for a hero being healed', () => {
    const hero = buildCombatant(50);

    combatCombatantTakeDamage(hero, -25);

    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: hero.id, amount: 25 },
    ]);
  });

  it('emits a damage event for an enemy combatant too', () => {
    const enemy = buildCombatant(100, true);

    combatCombatantTakeDamage(enemy, 25);

    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: enemy.id, amount: -25 },
    ]);
  });

  it('tags the event with the given variant for a damaging hit', () => {
    const hero = buildCombatant(100);

    combatCombatantTakeDamage(hero, 25, 'critical');

    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: hero.id, amount: -25, variant: 'critical' },
    ]);
  });

  it('drops the variant on a heal', () => {
    const hero = buildCombatant(50);

    combatCombatantTakeDamage(hero, -25, 'critical');

    expect(combatantDamageEvents()[0].variant).toBeUndefined();
  });

  it('does not emit an event when the amount is zero', () => {
    const hero = buildCombatant(100);

    combatCombatantTakeDamage(hero, 0);

    expect(combatantDamageEvents()).toHaveLength(0);
  });

  it('spends a shield before HP and emits a shield event', () => {
    const hero = buildTestCombatant({ hp: 100, shield: 40 });

    combatCombatantTakeDamage(hero, 25, 'critical');

    expect(hero.shield).toBe(15);
    expect(hero.hp).toBe(100);
    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: hero.id, amount: -25, variant: 'shield' },
    ]);
  });

  it('bleeds the overflow into HP when a hit breaks the shield', () => {
    const hero = buildTestCombatant({ hp: 100, shield: 10 });

    combatCombatantTakeDamage(hero, 60, 'critical');

    expect(hero.shield).toBe(0);
    expect(hero.hp).toBe(50);
    expect(combatantDamageEvents()).toMatchObject([
      { amount: -10, variant: 'shield' },
      { amount: -50, variant: 'critical' },
    ]);
  });

  it('plays death-monster when an enemy dies', () => {
    combatCombatantTakeDamage(buildCombatant(10, true), 25);

    expect(playGameSFX).toHaveBeenCalledExactlyOnceWith('death-monster');
  });

  it('plays death when a hero dies', () => {
    combatCombatantTakeDamage(buildCombatant(10), 25);

    expect(playGameSFX).toHaveBeenCalledExactlyOnceWith('death');
  });

  it('plays no death sound for a non-lethal hit or an already-dead target', () => {
    combatCombatantTakeDamage(buildCombatant(100, true), 25);
    combatCombatantTakeDamage(buildCombatant(0, true), 25);

    expect(playGameSFX).not.toHaveBeenCalled();
  });

  it('plays no death sound in a muted event scope', () => {
    combatEventScopeRun({ keyPrefix: 'sim-', muted: true }, () =>
      combatCombatantTakeDamage(buildCombatant(10, true), 25),
    );

    expect(playGameSFX).not.toHaveBeenCalled();
  });

  it('heals HP without touching the shield', () => {
    const hero = buildTestCombatant({ hp: 50, shield: 40 });

    combatCombatantTakeDamage(hero, -25);

    expect(hero.hp).toBe(75);
    expect(hero.shield).toBe(40);
  });
});

describe('combatCombatantTakeEnergyDamage', () => {
  beforeEach(() => {
    combatantDamageEvents.set([]);
  });

  it('emits a signed energy event for a restore', () => {
    const hero = buildTestCombatant({ ep: 10 });

    combatCombatantTakeEnergyDamage(hero, -15);

    expect(hero.ep).toBe(25);
    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: hero.id, amount: 15, variant: 'energy' },
    ]);
  });

  it('does not emit an event when the amount is zero', () => {
    combatCombatantTakeEnergyDamage(buildTestCombatant(), 0);

    expect(combatantDamageEvents()).toHaveLength(0);
  });
});
