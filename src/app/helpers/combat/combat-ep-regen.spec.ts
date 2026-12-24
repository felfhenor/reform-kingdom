import { combatantRegenEp } from '@helpers/combat/combat-ep-regen';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { defaultStats } from '@helpers/defaults';
import type { Combatant } from '@interfaces';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/combat/combat-damage-events');

import { buildMonsterCombatant } from '@/testing/builders';

function combatant(spirit: number, overrides: Partial<Combatant>): Combatant {
  const monster = ensureMonster({
    name: 'Caster',
    baseStats: { ...defaultStats(), Health: 40, Energy: 100, Spirit: spirit },
  });
  return buildMonsterCombatant(monster, overrides);
}

describe('combatantRegenEp', () => {
  it('restores EP scaled by Spirit', () => {
    const low = combatant(4, { ep: 10 });
    const high = combatant(9, { ep: 10 });

    combatantRegenEp(low);
    combatantRegenEp(high);

    expect(low.ep).toBeGreaterThan(10);
    expect(high.ep).toBeGreaterThan(low.ep);
  });

  it.each([
    ['stops at max Energy', { spirit: 50, ep: 95, hp: 40, expected: 100 }],
    [
      'does nothing without Spirit',
      { spirit: 0, ep: 10, hp: 40, expected: 10 },
    ],
    ['does nothing for the dead', { spirit: 5, ep: 10, hp: 0, expected: 10 }],
  ])('%s', (_title, { spirit, ep, hp, expected }) => {
    const target = combatant(spirit, { ep, hp });

    combatantRegenEp(target);

    expect(target.ep).toBe(expected);
  });
});
