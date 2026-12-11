import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/task/task-events');

import {
  ensureEncounter,
  ensureEncounterRandom,
} from '@helpers/content/ensure-encounternode';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { ensureTown } from '@helpers/content/ensure-town';
import {
  ANALYZE_KILLS_BY_RARITY,
  bestiaryAnalyzedCount,
  bestiaryMonsters,
  isMonsterAnalyzed,
  isMonsterDiscovered,
  monsterRecordAnalyze,
  monsterRecordKill,
  monsterSourceNodeNames,
  repairInvalidBestiaryLevels,
  syncBestiaryAnalyzed,
} from '@helpers/kingdom/bestiary';
import { bestiaryState } from '@helpers/state-game';
import {
  taskEventMonsterKilled,
  taskEventMonstersAnalyzed,
} from '@helpers/task/task-events';
import type {
  EncounterId,
  EncounterRandomId,
  GameStateBestiary,
  MonsterId,
  TownId,
} from '@interfaces';

import { captureAnalyticsEvents } from '@/testing/analytics';
import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';

const goblinId = 'goblin' as MonsterId;
const staleId = 'stale' as MonsterId;
const guardOnlyId = 'guard-only' as MonsterId;

function entry(
  overrides: Partial<GameStateBestiary[MonsterId]> = {},
): GameStateBestiary[MonsterId] {
  return {
    foundAt: 1000,
    kills: 1,
    minLevelFound: 3,
    maxLevelFound: 3,
    foundAtNodes: [],
    analyzed: false,
    ...overrides,
  };
}

function seedGoblin(overrides?: Partial<GameStateBestiary[MonsterId]>): void {
  seedGamestate((state) => {
    if (overrides) state.bestiary[goblinId] = entry(overrides);
  });
}

function recordKill(
  level: number,
  node?: string,
): GameStateBestiary[MonsterId] {
  inTick(() => monsterRecordKill(goblinId, level, node));
  return bestiaryState()[goblinId];
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Date, 'now').mockReturnValue(5000);
  seedContent([ensureMonster({ id: goblinId, name: 'Goblin' })]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('monsterRecordKill', () => {
  it('creates a new entry on the first kill', () => {
    seedGoblin();

    expect(recordKill(3, 'Field Ruins')).toEqual(
      entry({ foundAt: 5000, foundAtNodes: ['Field Ruins'] }),
    );
  });

  it('increments kills and widens the level range in both directions', () => {
    seedGoblin({ kills: 2, minLevelFound: 3, maxLevelFound: 5 });

    recordKill(7);
    const result = recordKill(1);

    expect(result).toMatchObject({
      foundAt: 1000,
      kills: 4,
      minLevelFound: 1,
      maxLevelFound: 7,
    });
  });

  it('adds each new location once', () => {
    seedGoblin({ foundAtNodes: ['Field Ruins'] });

    recordKill(3, 'Field Ruins');
    const result = recordKill(3, 'Swamp');

    expect(result.foundAtNodes).toEqual(['Field Ruins', 'Swamp']);
  });

  it('treats a non-finite or missing existing range as unset', () => {
    seedGoblin({ minLevelFound: NaN, maxLevelFound: undefined as never });

    expect(recordKill(4)).toMatchObject({ minLevelFound: 4, maxLevelFound: 4 });
  });

  it('waits for a deferred write before reporting the kill total', async () => {
    seedGoblin();

    monsterRecordKill(goblinId, 3);
    expect(taskEventMonsterKilled).not.toHaveBeenCalled();

    await vi.waitFor(() =>
      expect(taskEventMonsterKilled).toHaveBeenCalledWith(goblinId, 1),
    );
  });

  it('sends the bestiary unlock event only on the first kill', () => {
    seedGoblin();
    const events = captureAnalyticsEvents();

    recordKill(3);
    recordKill(3);

    expect(events).toEqual(['Progress:Bestiary:Unlock:Goblin']);
  });
});

describe('repairInvalidBestiaryLevels', () => {
  it('leaves an entry with a valid level range untouched', () => {
    const bestiary = {
      [goblinId]: entry({ minLevelFound: 2, maxLevelFound: 5 }),
    };

    expect(repairInvalidBestiaryLevels(bestiary)).toEqual(bestiary);
  });

  it('collapses a non-finite or missing range to a single unknown level', () => {
    const repaired = repairInvalidBestiaryLevels({
      [goblinId]: entry({ minLevelFound: NaN, maxLevelFound: 5 }),
      [staleId]: { foundAt: 1000, kills: 2, foundAtNodes: [] } as never,
    });

    expect(repaired[goblinId]).toMatchObject({
      minLevelFound: 1,
      maxLevelFound: 1,
    });
    expect(repaired[staleId]).toMatchObject({
      kills: 2,
      minLevelFound: 1,
      maxLevelFound: 1,
    });
  });
});

describe('monsterSourceNodeNames', () => {
  it('lists static encounters that fight the monster and random nodes that pool it', () => {
    seedContent([
      ensureEncounter({
        id: 'field-ruins' as EncounterId,
        name: 'Field Ruins',
        fights: [{ monsters: [{ monsterId: goblinId }] }],
      }),
      ensureEncounter({
        id: 'swamp' as EncounterId,
        name: 'Swamp',
        fights: [{ monsters: [{ monsterId: staleId }] }],
      }),
      ensureEncounterRandom({
        id: 'wilds' as EncounterRandomId,
        name: 'The Wilds',
        creaturePool: [{ monsterId: goblinId, weight: 1 }],
      }),
    ]);

    expect(monsterSourceNodeNames(goblinId)).toEqual([
      'Field Ruins',
      'The Wilds',
    ]);
  });

  it('lists where a chaos-shuffled monster now spawns, not where it was placed', () => {
    seedContent([
      ensureEncounter({
        id: 'field-ruins' as EncounterId,
        name: 'Field Ruins',
        fights: [{ monsters: [{ monsterId: goblinId }] }],
      }),
    ]);
    seedGamestate((state) => {
      state.chaos.seed = 'seed';
      state.chaos.monsters = {
        [goblinId]: staleId,
        [staleId]: guardOnlyId,
        [guardOnlyId]: goblinId,
      };
    });

    expect(monsterSourceNodeNames(staleId)).toEqual(['Field Ruins']);
    expect(monsterSourceNodeNames(goblinId)).toEqual([]);
  });
});

describe('bestiaryMonsters', () => {
  it('leaves out guardian-only monsters but keeps guardians that also spawn', () => {
    seedContent([
      ensureMonster({ id: goblinId, name: 'Goblin' }),
      ensureMonster({ id: staleId, name: 'Stale' }),
      ensureMonster({ id: guardOnlyId, name: 'Town Guard' }),
      ensureEncounter({
        id: 'field-ruins' as EncounterId,
        name: 'Field Ruins',
        fights: [{ monsters: [{ monsterId: staleId }] }],
      }),
      ensureTown({
        id: 'town' as TownId,
        name: 'Town',
        defense: {
          guardian: {
            reputationTiers: [
              {
                tier: 0,
                guardians: [
                  { monsterId: staleId, quantity: 1 },
                  { monsterId: guardOnlyId, quantity: 1 },
                ],
              },
            ],
          },
        },
      }),
    ]);

    expect(bestiaryMonsters().map((monster) => monster.id)).toEqual([
      goblinId,
      staleId,
    ]);
  });
});

describe('monsterRecordAnalyze', () => {
  it('discovers an unkilled monster with a zero-kill entry', () => {
    seedGoblin();

    const first = inTick(() => monsterRecordAnalyze(goblinId, 4, 'Swamp'));

    expect(first).toBe(true);
    expect(isMonsterDiscovered(goblinId)).toBe(true);
    expect(bestiaryState()[goblinId]).toEqual(
      entry({
        foundAt: 5000,
        kills: 0,
        minLevelFound: 4,
        maxLevelFound: 4,
        foundAtNodes: ['Swamp'],
        analyzed: true,
      }),
    );
    expect(taskEventMonstersAnalyzed).toHaveBeenCalledWith(1);
  });

  it('only flags an existing entry, leaving its kill history alone', () => {
    seedGoblin({ kills: 3, foundAtNodes: ['Field Ruins'] });

    inTick(() => monsterRecordAnalyze(goblinId, 9, 'Swamp'));

    expect(bestiaryState()[goblinId]).toEqual(
      entry({ kills: 3, foundAtNodes: ['Field Ruins'], analyzed: true }),
    );
  });

  it('is a no-op once analyzed', () => {
    seedGoblin({ analyzed: true });

    expect(inTick(() => monsterRecordAnalyze(goblinId, 3))).toBe(false);
    expect(taskEventMonstersAnalyzed).not.toHaveBeenCalled();
  });
});

describe('analysis by kills', () => {
  it('analyzes a common monster on the kill that reaches its threshold', () => {
    seedGoblin({ kills: ANALYZE_KILLS_BY_RARITY.Common - 2 });

    expect(inTick(() => monsterRecordKill(goblinId, 3))).toBe(false);
    expect(isMonsterAnalyzed(goblinId)).toBe(false);
    expect(inTick(() => monsterRecordKill(goblinId, 3))).toBe(true);
    expect(isMonsterAnalyzed(goblinId)).toBe(true);
  });

  it('analyzes a legendary monster at its own, lower kill threshold', () => {
    seedContent([
      ensureMonster({ id: goblinId, name: 'Goblin', rarity: 'Legendary' }),
    ]);
    seedGoblin();
    const kills = ANALYZE_KILLS_BY_RARITY.Legendary;

    const analyzedByKill = Array.from({ length: kills }, () =>
      inTick(() => monsterRecordKill(goblinId, 3)),
    );

    expect(kills).toBeLessThan(ANALYZE_KILLS_BY_RARITY.Common);
    expect(analyzedByKill).toEqual([
      ...new Array<boolean>(kills - 1).fill(false),
      true,
    ]);
  });
});

describe('syncBestiaryAnalyzed', () => {
  it('flags pre-Analyze entries and ones past the kill threshold only', () => {
    const legacy: Partial<GameStateBestiary[MonsterId]> = entry();
    delete legacy.analyzed;
    const synced = syncBestiaryAnalyzed({
      [goblinId]: legacy as GameStateBestiary[MonsterId],
      [staleId]: entry({ kills: 5, analyzed: false }),
    });

    expect(synced[goblinId].analyzed).toBe(true);
    expect(synced[staleId].analyzed).toBe(false);
  });

  it('applies kill thresholds retroactively', () => {
    const synced = syncBestiaryAnalyzed({
      [goblinId]: entry({
        kills: ANALYZE_KILLS_BY_RARITY.Common,
        analyzed: false,
      }),
    });

    expect(synced[goblinId].analyzed).toBe(true);
    expect(bestiaryAnalyzedCount(synced)).toBe(1);
  });
});
