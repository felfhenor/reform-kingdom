import { ensureTask } from '@helpers/content/ensure-task';
import { ensureTrainer } from '@helpers/content/ensure-trainer';
import { tasksState } from '@helpers/state-game';
import {
  taskEventCombatOrdersSet,
  taskEventLevelReached,
  taskEventMonsterKilled,
  taskEventShrineLevel,
  taskEventTeachingLearned,
  taskEventTownReputationTier,
  taskEventTradeskillLevel,
} from '@helpers/task/task-events';
import type {
  IsContentItem,
  MonsterId,
  TaskId,
  TaskRequirement,
  TownId,
  TradeskillId,
  TrainerId,
  TrainerTeachingId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';

const GOBLIN = 'monster-goblin' as MonsterId;
const BLACKSMITHING = 'tradeskill-blacksmithing' as TradeskillId;
const LARSIA = 'town-larsia' as TownId;
const REYN = 'trainer-reyn' as TrainerId;
const REYN_TEACHING = 'teaching-health' as TrainerTeachingId;

const requirements: Record<string, TaskRequirement> = {
  level: { kind: 'ReachLevel', level: 5 },
  tradeskill: {
    kind: 'TradeskillLevel',
    tradeskillId: BLACKSMITHING,
    level: 5,
  },
  goblins: { kind: 'DefeatMonster', monsterId: GOBLIN, quantity: 25 },
  shrine: { kind: 'ShrineLevel', nodeName: 'Shrine of Izchak', level: 1 },
  reputation: { kind: 'TownReputationTier', townId: LARSIA, tier: 2 },
  teaching: { kind: 'LearnTeaching', trainerId: REYN },
  orders: { kind: 'SetCombatOrders', quantity: 3 },
};

function isComplete(key: string): boolean {
  return !!tasksState()[key as TaskId]?.completedAt;
}

beforeEach(() => {
  const content: IsContentItem[] = [
    ...Object.entries(requirements).map(([id, requirement], index) =>
      ensureTask({ id: id as TaskId, order: index, requirement }),
    ),
    ensureTrainer({ id: REYN, trainerTeachingIds: [REYN_TEACHING] }),
  ];
  seedContent(content);
  seedGamestate();
});

describe('task events', () => {
  it.each<
    [
      string,
      {
        task: string;
        misses: (() => Promise<void>)[];
        hit: () => Promise<void>;
      },
    ]
  >([
    [
      'only latches ReachLevel once the reported level meets it',
      {
        task: 'level',
        misses: [() => taskEventLevelReached(4)],
        hit: () => taskEventLevelReached(5),
      },
    ],
    [
      'matches TradeskillLevel on both the tradeskill and the level',
      {
        task: 'tradeskill',
        misses: [
          () =>
            taskEventTradeskillLevel('tradeskill-tailoring' as TradeskillId, 9),
          () => taskEventTradeskillLevel(BLACKSMITHING, 4),
        ],
        hit: () => taskEventTradeskillLevel(BLACKSMITHING, 5),
      },
    ],
    [
      'compares the lifetime kill total for DefeatMonster',
      {
        task: 'goblins',
        misses: [() => taskEventMonsterKilled(GOBLIN, 24)],
        hit: () => taskEventMonsterKilled(GOBLIN, 25),
      },
    ],
    [
      'matches ShrineLevel on the shrine node and level',
      {
        task: 'shrine',
        misses: [() => taskEventShrineLevel('Shrine of the Founder', 1)],
        hit: () => taskEventShrineLevel('Shrine of Izchak', 1),
      },
    ],
    [
      'matches TownReputationTier on the town and tier',
      {
        task: 'reputation',
        misses: [() => taskEventTownReputationTier(LARSIA, 1)],
        hit: () => taskEventTownReputationTier(LARSIA, 2),
      },
    ],
    [
      'credits LearnTeaching only for a teaching that trainer offers',
      {
        task: 'teaching',
        misses: [
          () => taskEventTeachingLearned('teaching-other' as TrainerTeachingId),
        ],
        hit: () => taskEventTeachingLearned(REYN_TEACHING),
      },
    ],
    [
      'latches SetCombatOrders once the enabled count meets it',
      {
        task: 'orders',
        misses: [() => taskEventCombatOrdersSet(2)],
        hit: () => taskEventCombatOrdersSet(3),
      },
    ],
  ])('%s', (_title, { task, misses, hit }) => {
    misses.forEach((miss) => void inTick(miss));
    expect(isComplete(task)).toBe(false);

    void inTick(hit);
    expect(isComplete(task)).toBe(true);
  });
});
