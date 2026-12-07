import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/town/crafting/town-craft-queue');
vi.mock('@helpers/task/task-events');
vi.mock('@helpers/world');

import { combatLog, resetCombatLog } from '@helpers/combat/combat-log';
import {
  TOWN_FIRST_VISIT_COMPLETED_CRAFT_COUNT,
  TOWN_FIRST_VISIT_CRAFT_COUNT,
} from '@helpers/config';
import { ensureTown } from '@helpers/content/ensure-town';
import { worldTownsState } from '@helpers/state-game';
import { taskEventTownVisited } from '@helpers/task/task-events';
import {
  townCompleteInitialCrafts,
  townQueueInitialCrafts,
} from '@helpers/town/crafting/town-craft-queue';
import { isPartyAtTown, townMarkVisited } from '@helpers/town/town-visit';
import { worldNodeAtCurrentLocation } from '@helpers/world';
import type {
  EquipmentId,
  IsContentItem,
  ItemId,
  RecipeId,
  TownContent,
  TownContentInput,
  TownId,
  TownNodeState,
  WorldNodeEntry,
} from '@interfaces';

import { captureAnalyticsEvents } from '@/testing/analytics';
import {
  buildTownCraftQueueEntry,
  buildTownNodeState,
  buildTownStockEntry,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';

const townId = 'larsia' as TownId;
const oreId = 'copper-ore' as ItemId;

function seedTown(
  overrides: TownContentInput = {},
  otherContent: IsContentItem[] = [],
): TownContent {
  const town = ensureTown({ id: townId, name: 'Larsia', ...overrides });
  seedContent([town, ...otherContent]);
  return town;
}

function seedTownState(existing?: Partial<TownNodeState>): void {
  seedGamestate((state) => {
    state.clock.numTicks = 500;
    if (existing) state.world.towns[townId] = buildTownNodeState(existing);
  });
}

function visitedTown(): TownNodeState {
  inTick(() => townMarkVisited(townId));
  return worldTownsState()[townId];
}

beforeEach(() => {
  vi.clearAllMocks();
  seedTown();
});

describe('townMarkVisited', () => {
  it('activates a fresh town with empty progress, starting the raid cooldown at the current tick', () => {
    seedTownState();

    expect(visitedTown()).toMatchObject(
      buildTownNodeState({
        firstVisitedAtTick: 500,
        lastRaidResolvedAtTick: 500,
      }),
    );
  });

  it('fires the visit analytics, task event and log on first visit', () => {
    seedTownState();
    resetCombatLog();
    const events = captureAnalyticsEvents();

    visitedTown();

    expect(events).toContain('Town:Visit:Larsia');
    expect(taskEventTownVisited).toHaveBeenCalledWith(townId);
    expect(combatLog().map((entry) => entry.message)).toEqual([
      'You arrived at **Larsia** for the first time.',
    ]);
  });

  it('keeps progress the town accrued before it was activated', () => {
    const existing = buildTownNodeState({
      lastProcessedTick: { worker: 42 },
      stock: [buildTownStockEntry('sword' as EquipmentId, 10)],
      craftQueue: [
        buildTownCraftQueueEntry({
          recipeId: 'ring' as RecipeId,
          ticksIntoCraft: 3,
        }),
      ],
      reputation: 250,
      hiddenGold: 1200,
      lastRaidResolvedAtTick: 42,
    });
    seedTownState(existing);

    expect(visitedTown()).toMatchObject(existing);
  });

  it('seeds materials from threshold defaults, letting existing quantities win', () => {
    seedTown({
      materialThresholds: [
        { itemId: 'gold-coin' as ItemId, default: 5000 },
        { itemId: oreId, default: 30 },
        { itemId: 'amber' as ItemId },
      ],
    });
    seedTownState({ materials: { [oreId]: 8 } });

    expect(visitedTown().materials).toEqual({
      'gold-coin': 5000,
      [oreId]: 8,
    });
  });

  it('completes initial crafts before queueing more on first visit', () => {
    seedTownState();

    visitedTown();

    // Only the town and count args: the state arg is an Immer draft, revoked once the update ends.
    const [, completedTown, completedCount] = vi.mocked(
      townCompleteInitialCrafts,
    ).mock.calls[0];
    const [, queuedTown, queuedCount] = vi.mocked(townQueueInitialCrafts).mock
      .calls[0];
    expect(completedTown.id).toBe(townId);
    expect(completedCount).toBe(TOWN_FIRST_VISIT_COMPLETED_CRAFT_COUNT);
    expect(queuedTown.id).toBe(townId);
    expect(queuedCount).toBe(TOWN_FIRST_VISIT_CRAFT_COUNT);
    expect(
      vi.mocked(townCompleteInitialCrafts).mock.invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(townQueueInitialCrafts).mock.invocationCallOrder[0],
    );
  });

  it('is a no-op and fires no analytics or log if the town was already visited', () => {
    seedTownState({ firstVisitedAtTick: 100 });
    resetCombatLog();
    const events = captureAnalyticsEvents();

    expect(visitedTown().firstVisitedAtTick).toBe(100);
    expect(townQueueInitialCrafts).not.toHaveBeenCalled();
    expect(townCompleteInitialCrafts).not.toHaveBeenCalled();
    expect(events).toEqual([]);
    expect(combatLog()).toEqual([]);
  });
});

describe('isPartyAtTown', () => {
  it.each([
    [
      'is false when the current location is a different town',
      {
        otherContent: [
          ensureTown({ id: 'other-town' as TownId, name: 'Otherton' }),
        ],
        nodeName: 'Otherton',
        expected: false,
      },
    ],
    [
      'is true when the current location resolves to this town',
      { otherContent: [], nodeName: 'Larsia', expected: true },
    ],
  ])('%s', (_title, { otherContent, nodeName, expected }) => {
    seedTown({}, otherContent);
    vi.mocked(worldNodeAtCurrentLocation).mockReturnValue({
      nodeName,
      nodeData: { type: 'NonPlayerKingdom' },
    } as WorldNodeEntry);

    expect(isPartyAtTown(townId)).toBe(expected);
  });
});
