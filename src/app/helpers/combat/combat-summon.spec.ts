import {
  combatantHasLivingSummon,
  combatSummonMonster,
} from '@helpers/combat/combat-summon';
import { combatTurnCombatant } from '@helpers/combat/combat-turn-queue';
import { ensureEdict } from '@helpers/content/ensure-edict';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { defaultStats } from '@helpers/defaults';
import { recomputeGlobalEffectSums } from '@helpers/hero/global-effect-state';
import type { EdictId, MonsterId } from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  buildCombat,
  buildMonsterCombatant,
  buildTestCombatant,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

const wolf = ensureMonster({
  id: 'wolf' as MonsterId,
  name: 'Wolf',
  baseStats: { ...defaultStats(), Health: 50 },
});

beforeEach(() => {
  seedContent([wolf]);
});

describe('combatSummonMonster', () => {
  it("adds a hero's summon to the helpers at the caster's level", () => {
    const hero = buildTestCombatant({ id: 'hero-1', level: 7 });
    const combat = buildCombat({ heroes: [hero] });

    const summon = combatSummonMonster(combat, hero, wolf.id);

    expect(combat.helpers).toEqual([summon]);
    expect(combat.guardians).toEqual([]);
    expect(summon).toMatchObject({
      isEnemy: false,
      summonerId: 'hero-1',
      level: 7,
      monsterId: wolf.id,
    });
  });

  it("adds an enemy's summon to the guardians", () => {
    const enemy = buildMonsterCombatant(wolf, { id: 'enemy-1' });
    const combat = buildCombat({ guardians: [enemy] });

    const summon = combatSummonMonster(combat, enemy, wolf.id);

    expect(combat.guardians).toEqual([enemy, summon]);
    expect(summon?.isEnemy).toBe(true);
  });

  it('scales only enemy summons by enemy stat edicts', () => {
    const fury = ensureEdict({
      id: 'fury' as EdictId,
      name: 'Fury',
      effects: [{ effectType: 'EnemyStatPercent', value: 25 }],
    });
    seedContent([wolf, fury]);
    seedGamestate((state) => {
      state.edicts = [fury.id];
      recomputeGlobalEffectSums(state);
    });
    const hero = buildTestCombatant({ id: 'hero-1' });
    const enemy = buildMonsterCombatant(wolf, { id: 'enemy-1' });
    const combat = buildCombat({ heroes: [hero], guardians: [enemy] });

    expect(combatSummonMonster(combat, hero, wolf.id)?.baseStats.Health).toBe(
      50,
    );
    expect(combatSummonMonster(combat, enemy, wolf.id)?.baseStats.Health).toBe(
      63,
    );
  });

  it('gives only enemy summons the level-lead initiative bonus', () => {
    const lynx = ensureMonster({
      id: 'lynx' as MonsterId,
      baseStats: { ...defaultStats(), Agility: 20 },
    });
    seedContent([lynx]);
    const hero = buildTestCombatant({ id: 'hero-1', level: 5 });
    const enemy = buildMonsterCombatant(lynx, { id: 'enemy-1', level: 7 });
    const combat = buildCombat({ heroes: [hero], guardians: [enemy] });

    const ally = combatSummonMonster(combat, hero, lynx.id);
    const foe = combatSummonMonster(combat, enemy, lynx.id);

    expect(ally?.statBoosts.Agility).toBe(0);
    expect(foe?.statBoosts.Agility).toBeGreaterThan(0);
  });

  it("replaces only the caster's own previous summon", () => {
    const hero = buildTestCombatant({ id: 'hero-1' });
    const other = buildTestCombatant({ id: 'hero-2' });
    const combat = buildCombat({ heroes: [hero, other] });

    const first = combatSummonMonster(combat, hero, wolf.id);
    const othersSummon = combatSummonMonster(combat, other, wolf.id);
    const second = combatSummonMonster(combat, hero, wolf.id);

    expect(combat.helpers).toEqual([othersSummon, second]);
    expect(combat.helpers).not.toContain(first);
  });

  it('never reuses a label, even after a summon is replaced or on the other side', () => {
    const enemyA = buildMonsterCombatant(wolf, { id: 'enemy-1' });
    const enemyB = buildMonsterCombatant(wolf, { id: 'enemy-2' });
    const hero = buildTestCombatant({ id: 'hero-1' });
    const combat = buildCombat({
      heroes: [hero],
      guardians: [enemyA, enemyB],
    });

    const labels = [
      combatSummonMonster(combat, enemyA, wolf.id),
      combatSummonMonster(combat, enemyB, wolf.id),
      combatSummonMonster(combat, enemyA, wolf.id),
      combatSummonMonster(combat, hero, wolf.id),
    ].map((summon) => summon?.name.match(/\[(\w+)\]$/)?.[1]);

    expect(labels).toEqual(['C', 'D', 'E', 'F']);
  });

  it('does nothing for an unknown monster', () => {
    const hero = buildTestCombatant();
    const combat = buildCombat({ heroes: [hero] });

    expect(combatSummonMonster(combat, hero, 'missing')).toBeUndefined();
    expect(combat.helpers).toEqual([]);
  });
});

describe('combatantHasLivingSummon', () => {
  it('is true only while the summon is alive', () => {
    const hero = buildTestCombatant({ id: 'hero-1' });
    const combat = buildCombat({ heroes: [hero] });

    expect(combatantHasLivingSummon(combat, hero)).toBe(false);

    const summon = combatSummonMonster(combat, hero, wolf.id)!;
    expect(combatantHasLivingSummon(combat, hero)).toBe(true);

    summon.hp = 0;
    expect(combatantHasLivingSummon(combat, hero)).toBe(false);
  });
});

describe('combatTurnCombatant', () => {
  it('finds nobody once a summon has been replaced', () => {
    const hero = buildTestCombatant({ id: 'hero-1' });
    const combat = buildCombat({ heroes: [hero] });
    const first = combatSummonMonster(combat, hero, wolf.id)!;
    const turnOf = (c: { id: string }) =>
      combatTurnCombatant(combat, { combatantId: c.id });

    expect(turnOf(hero)).toBe(hero);
    expect(turnOf(first)).toBe(first);

    combatSummonMonster(combat, hero, wolf.id);
    expect(turnOf(first)).toBeUndefined();
  });
});
