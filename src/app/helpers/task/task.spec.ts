import {
  ensureTask,
  ensureTaskRequirement,
} from '@helpers/content/ensure-task';
import { ensureTown } from '@helpers/content/ensure-town';
import { ensureTrainer } from '@helpers/content/ensure-trainer';
import {
  isTaskImpossibleThisRun,
  taskRequirementNodeName,
} from '@helpers/task/task';
import type { TownId, TrainerId } from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const TOWN = 'town-elfheim' as TownId;
const TRAINER = 'trainer-reyn' as TrainerId;

beforeEach(() => {
  seedContent([
    ensureTown({ id: TOWN, name: 'Elfheim' }),
    ensureTrainer({ id: TRAINER, name: 'Reyn Astra' }),
  ]);
});

describe('taskRequirementNodeName', () => {
  it.each<
    [
      string,
      {
        requirement: Parameters<typeof ensureTaskRequirement>[0];
        expected?: string;
      },
    ]
  >([
    [
      'uses the node name directly for node requirements',
      {
        requirement: { kind: 'ShrineLevel', nodeName: 'Shrine of the Founder' },
        expected: 'Shrine of the Founder',
      },
    ],
    [
      'resolves trainer requirements to the trainer node',
      {
        requirement: { kind: 'LearnTeaching', trainerId: TRAINER },
        expected: 'Reyn Astra',
      },
    ],
    [
      'resolves town requirements to the town node',
      {
        requirement: { kind: 'TownReputationTier', townId: TOWN },
        expected: 'Elfheim',
      },
    ],
    [
      'is undefined for requirements with no node',
      { requirement: { kind: 'ReachLevel' } },
    ],
  ])('%s', (_title, { requirement, expected }) => {
    expect(taskRequirementNodeName(ensureTaskRequirement(requirement))).toBe(
      expected,
    );
  });
});

describe('isTaskImpossibleThisRun', () => {
  it('is true only for tasks set at a node type removed this run', () => {
    seedWorldNodes([{ name: 'Woods', type: 'GatherNode' }]);
    const gather = ensureTask({
      requirement: ensureTaskRequirement({
        kind: 'GatherItem',
        nodeName: 'Woods',
      }),
    });
    const level = ensureTask({
      requirement: ensureTaskRequirement({ kind: 'ReachLevel' }),
    });

    seedGamestate();
    expect(isTaskImpossibleThisRun(gather)).toBe(false);

    seedGamestate((state) => {
      state.globalEffectSums.removedWorldNodeTypes.GatherNode = true;
    });
    expect(isTaskImpossibleThisRun(gather)).toBe(true);
    expect(isTaskImpossibleThisRun(level)).toBe(false);
  });

  it('is true for crafting and rescue tasks while those features are disabled', () => {
    const task = (kind: 'CraftRecipe' | 'TradeskillLevel' | 'RescueWorker') =>
      ensureTask({ requirement: ensureTaskRequirement({ kind }) });

    seedGamestate((state) => {
      state.globalEffectSums.tradeskillsDisabled = true;
    });
    expect(isTaskImpossibleThisRun(task('CraftRecipe'))).toBe(true);
    expect(isTaskImpossibleThisRun(task('TradeskillLevel'))).toBe(true);
    expect(isTaskImpossibleThisRun(task('RescueWorker'))).toBe(false);

    seedGamestate((state) => {
      state.globalEffectSums.workersDisabled = true;
    });
    expect(isTaskImpossibleThisRun(task('RescueWorker'))).toBe(true);
  });
});
