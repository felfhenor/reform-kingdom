import { ensureEncounterRandom } from '@helpers/content/ensure-encounternode';
import { generateEncounterRandomFights } from '@helpers/encounter/encounter-random-generate';
import type {
  EncounterRandomContent,
  EncounterRandomId,
  MonsterId,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

const slime = { monsterId: 'Slime' as MonsterId, weight: 3 };

// Fixed ranges and a single-creature pool, so every roll is decided.
function shrine(overrides: Partial<EncounterRandomContent> = {}) {
  return ensureEncounterRandom({
    id: 'gobslime-shrine' as EncounterRandomId,
    levelRange: { min: 10, max: 20 },
    encounterRange: { min: 3, max: 3 },
    combatantRange: { min: 2, max: 6 },
    creaturePool: [slime],
    ...overrides,
  });
}

describe('generateEncounterRandomFights', () => {
  it('ramps level and combatant count from each ranges min to max across the fights', () => {
    const fights = generateEncounterRandomFights(shrine());

    expect(fights.map((fight) => fight.level)).toEqual([10, 15, 20]);
    expect(fights.map((fight) => fight.monsters.length)).toEqual([2, 4, 6]);
  });

  it('makes a lone fight the hardest of each range', () => {
    const [fight] = generateEncounterRandomFights(
      shrine({ encounterRange: { min: 1, max: 1 } }),
    );

    expect(fight.level).toBe(20);
    expect(fight.monsters).toHaveLength(6);
  });

  it.each([
    [
      'never picks a weight-0 monster',
      { goblinWeight: 0, slimeWeight: 3, only: 'Slime' },
    ],
    [
      'picks only the weighted monster',
      { goblinWeight: 1, slimeWeight: 0, only: 'Goblin' },
    ],
  ])('%s', (_title, { goblinWeight, slimeWeight, only }) => {
    const pool = [
      { monsterId: 'Goblin' as MonsterId, weight: goblinWeight },
      { ...slime, weight: slimeWeight },
    ];

    const picked = generateEncounterRandomFights(
      shrine({ creaturePool: pool }),
    ).flatMap((fight) => fight.monsters.map((m) => m.monsterId));

    expect(picked.length).toBeGreaterThan(0);
    expect(new Set(picked)).toEqual(new Set([only]));
  });

  it('fills slots with UNKNOWN when the pool is empty', () => {
    const content = shrine({
      encounterRange: { min: 1, max: 1 },
      combatantRange: { min: 1, max: 1 },
      creaturePool: [],
    });

    expect(generateEncounterRandomFights(content)[0].monsters).toEqual([
      { monsterId: 'UNKNOWN' },
    ]);
  });
});
