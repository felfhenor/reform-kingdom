import { ensureTrainer } from '@helpers/content/ensure-trainer';
import { defaultEquipment, defaultGameState } from '@helpers/defaults';
import { taskStateRequirementSatisfied } from '@helpers/task/task-requirement-state';
import { TOWN_REPUTATION_THRESHOLDS } from '@helpers/town/reputation/town-reputation';
import type {
  Character,
  CollectibleId,
  CombatOrderClause,
  CombatOrderClauseId,
  EquipmentId,
  EquipmentItem,
  GameState,
  IsContentItem,
  ItemId,
  JobId,
  MonsterId,
  TaskRequirementStateBased,
  TownId,
  TradeskillId,
  TrainerId,
  TrainerTeachingId,
  WorkerId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  buildCharacter,
  buildEquipmentItem,
  buildTownNodeState,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';

const TRAINER = 'trainer-reyn' as TrainerId;
const TEACHING = 'teaching-health' as TrainerTeachingId;
const OTHER_TEACHING = 'teaching-other' as TrainerTeachingId;
const BLACKSMITHING = 'tradeskill-blacksmithing' as TradeskillId;
const STICK = 'item-stick' as ItemId;
const RUBY = 'collectible-ruby' as CollectibleId;
const WORKER = 'worker-welch' as WorkerId;

const WARRIOR = 'job-warrior' as JobId;
const TOWN = 'town-larsia' as TownId;

function hero(
  level: number,
  teachings: TrainerTeachingId[] = [],
  overrides: Partial<Character> = {},
): Character {
  return buildCharacter({
    jobId: WARRIOR,
    level,
    teachings: { [WARRIOR]: teachings },
    ...overrides,
  });
}

function equipmentItem(infusedItemIds: (ItemId | null)[]): EquipmentItem {
  return buildEquipmentItem('equipment-sword' as EquipmentId, {
    infusedItemIds,
  });
}

function withTradeskillLevel(state: GameState, level: number): GameState {
  state.tradeskills[BLACKSMITHING] = {
    level,
    xp: { current: 0, maximum: 10 },
    queue: [],
  };
  return state;
}

beforeEach(() => {
  const content: IsContentItem[] = [
    ensureTrainer({
      id: TRAINER,
      name: 'Reyn Astra',
      trainerTeachingIds: [TEACHING],
    }),
  ];
  seedContent(content);
});

describe('taskStateRequirementSatisfied', () => {
  it('uses the highest hero level for ReachLevel', () => {
    const state = defaultGameState();
    state.world.party = [hero(1), hero(3)];

    expect(
      taskStateRequirementSatisfied(state, { kind: 'ReachLevel', level: 3 }),
    ).toBe(true);
    expect(
      taskStateRequirementSatisfied(state, { kind: 'ReachLevel', level: 4 }),
    ).toBe(false);
  });

  it('checks the tradeskill building level', () => {
    const state = withTradeskillLevel(defaultGameState(), 5);
    const requirement = {
      kind: 'TradeskillLevel' as const,
      tradeskillId: BLACKSMITHING,
      level: 5,
    };

    expect(taskStateRequirementSatisfied(state, requirement)).toBe(true);
    expect(
      taskStateRequirementSatisfied(state, { ...requirement, level: 6 }),
    ).toBe(false);
  });

  it.each<
    [
      string,
      {
        requirement: TaskRequirementStateBased;
        unlock: (state: GameState) => void;
      },
    ]
  >([
    [
      'needs the collectible currently owned',
      {
        requirement: { kind: 'OwnCollectible', collectibleId: RUBY },
        unlock: (state) =>
          (state.collectibles[RUBY] = { quantity: 1, foundAt: 1 }),
      },
    ],
    [
      'checks the worker discovery ledger for RescueWorker',
      {
        requirement: { kind: 'RescueWorker', workerId: WORKER },
        unlock: (state) => (state.discoveredWorkers[WORKER] = { foundAt: 1 }),
      },
    ],
    [
      'reads lifetime bestiary kills for DefeatMonster',
      {
        requirement: {
          kind: 'DefeatMonster',
          monsterId: 'goblin' as MonsterId,
          quantity: 25,
        },
        unlock: (state) =>
          (state.bestiary['goblin' as MonsterId] = {
            foundAt: 1,
            kills: 25,
            minLevelFound: 1,
            maxLevelFound: 2,
            foundAtNodes: [],
            analyzed: false,
          }),
      },
    ],
    [
      'treats an unbuilt shrine as level 0',
      {
        requirement: {
          kind: 'ShrineLevel',
          nodeName: 'Shrine of the Founder',
          level: 1,
        },
        unlock: (state) =>
          (state.shrines['Shrine of the Founder'] = { level: 1 }),
      },
    ],
  ])('%s', (_title, { requirement, unlock }) => {
    const state = defaultGameState();

    expect(taskStateRequirementSatisfied(state, requirement)).toBe(false);
    unlock(state);
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(true);
  });

  it('accepts any hero knowing any of the trainer teachings', () => {
    const state = defaultGameState();
    const requirement = { kind: 'LearnTeaching' as const, trainerId: TRAINER };

    state.world.party = [hero(3, [OTHER_TEACHING])];
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(false);

    state.world.party = [hero(3), hero(3, [TEACHING])];
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(true);
  });

  it('is unmet for an unknown trainer', () => {
    const state = defaultGameState();
    state.world.party = [hero(3, [TEACHING])];

    expect(
      taskStateRequirementSatisfied(state, {
        kind: 'LearnTeaching',
        trainerId: 'missing' as TrainerId,
      }),
    ).toBe(false);
  });

  it('counts analyzed bestiary entries for AnalyzeMonsters', () => {
    const state = defaultGameState();
    const requirement = { kind: 'AnalyzeMonsters' as const, quantity: 2 };
    const entry = {
      foundAt: 1,
      kills: 0,
      minLevelFound: 1,
      maxLevelFound: 1,
      foundAtNodes: [],
    };

    state.bestiary['a' as MonsterId] = { ...entry, analyzed: true };
    state.bestiary['b' as MonsterId] = { ...entry, analyzed: false };
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(false);
    state.bestiary['b' as MonsterId] = { ...entry, analyzed: true };
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(true);
  });

  it('converts town reputation into a tier', () => {
    const state = defaultGameState();
    const requirement = {
      kind: 'TownReputationTier' as const,
      townId: TOWN,
      tier: 2,
    };

    state.world.towns[TOWN] = buildTownNodeState({
      reputation: TOWN_REPUTATION_THRESHOLDS[2] - 1,
    });
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(false);

    state.world.towns[TOWN] = buildTownNodeState({
      reputation: TOWN_REPUTATION_THRESHOLDS[2],
    });
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(true);
  });

  it('needs a first visit for VisitTown', () => {
    const state = defaultGameState();
    const requirement = { kind: 'VisitTown' as const, townId: TOWN };

    state.world.towns[TOWN] = buildTownNodeState({ reputation: 0 });
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(false);

    state.world.towns[TOWN] = buildTownNodeState({
      reputation: 0,
      firstVisitedAtTick: 0,
    });
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(true);
  });

  it('finds an infusion on armory or equipped gear', () => {
    const requirement = { kind: 'InfuseEquipment' as const };

    const empty = defaultGameState();
    empty.armory = [equipmentItem([null])];
    expect(taskStateRequirementSatisfied(empty, requirement)).toBe(false);

    const inArmory = defaultGameState();
    inArmory.armory = [equipmentItem([null, STICK])];
    expect(taskStateRequirementSatisfied(inArmory, requirement)).toBe(true);

    const equipped = defaultGameState();
    equipped.world.party = [
      hero(1, [], {
        equipment: { ...defaultEquipment(), Weapon: equipmentItem([STICK]) },
      }),
    ];
    expect(taskStateRequirementSatisfied(equipped, requirement)).toBe(true);
  });

  it('needs enough enabled Combat Orders on one hero', () => {
    const requirement = { kind: 'SetCombatOrders' as const, quantity: 2 };
    const clause: CombatOrderClause = {
      id: 'clause' as CombatOrderClauseId,
      enabled: true,
      condition: { type: 'Always' },
      action: { type: 'RandomSkill' },
    };

    const state = defaultGameState();
    state.world.party = [
      hero(1, [], {
        combatOrders: { [WARRIOR]: [clause, { ...clause, enabled: false }] },
      }),
    ];
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(false);

    state.world.party = [
      hero(1, [], { combatOrders: { [WARRIOR]: [clause, clause] } }),
    ];
    expect(taskStateRequirementSatisfied(state, requirement)).toBe(true);
  });
});
