import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/pathfinding/pathfinding-travel');

import {
  ensureGathering,
  ensureGatherResult,
} from '@helpers/content/ensure-gathernode';
import { ensureItem } from '@helpers/content/ensure-item';
import { ensureRecipe } from '@helpers/content/ensure-recipe';
import { ensureWorker } from '@helpers/content/ensure-worker';
import { travelPathBaseTotalTicks } from '@helpers/hero/travel-cost-base';
import { applyMaterialDelta } from '@helpers/item/materials';
import { travelPathFrom } from '@helpers/pathfinding/pathfinding-travel';
import {
  canWorkerReachNode,
  workerGatherAssignmentIsValid,
  workerIdleReason,
  workerMaterialOptionsFrom,
  workerNodeBlockReason,
  workerStaminaCostToNode,
} from '@helpers/worker/worker-assignment';
import { defaultWorkerState } from '@helpers/worker/worker-progression';
import type {
  GatheringId,
  ItemId,
  PathNodeRule,
  RecipeId,
  TravelStep,
  WorkerContent,
  WorkerId,
  WorkerMaterialSourceNode,
  WorkerNodeBlockInput,
  WorkerState,
  WorkerStatusCrafting,
  WorldNodeEntry,
} from '@interfaces';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const workerId = 'weaver-nell' as WorkerId;
const copperId = 'copper-ore' as ItemId;
const woods = 'Wergen Woods';
const assignment = { nodeName: woods, itemId: copperId };
const path: TravelStep[] = [
  { kind: 'Move', mapName: 'TestMap', x: 1, y: 0 },
  { kind: 'Move', mapName: 'TestMap', x: 2, y: 0 },
];

let duchy: WorldNodeEntry;

function seedWorker(overrides: Partial<WorkerContent> = {}): void {
  seedContent([
    ensureWorker({ id: workerId, name: 'Weaver Nell', ...overrides }),
    ensureGathering({
      id: 'woods' as GatheringId,
      name: woods,
      gatherResults: [
        ensureGatherResult({
          chance: 10,
          items: [{ itemId: copperId, quantity: 1 }],
        }),
      ],
    }),
  ]);
}

function seedDiscovered(): void {
  seedGamestate((state) => {
    state.workers[workerId] = defaultWorkerState();
    state.visitedWorldNodes[woods] = { foundAt: 1 };
  });
}

function tripCost(): number {
  return travelPathBaseTotalTicks(path, duchy);
}

function staminaFor(cost: number): Partial<WorkerContent> {
  return {
    baseStats: {
      capacity: 5,
      gatherSpeed: 1,
      craftSpeed: 0,
      stamina: cost,
      combatPower: 0,
      combatSpeed: 0,
    },
    statsPerLevel: {
      capacity: 0,
      gatherSpeed: 0,
      craftSpeed: 0,
      stamina: 0,
      combatPower: 0,
      combatSpeed: 0,
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  duchy = seedWorldNodes([
    { name: 'The Duchy', type: 'Kingdom' },
    { name: woods, type: 'GatherNode' },
  ])['The Duchy'];
  vi.mocked(travelPathFrom).mockReturnValue(path);
  seedWorker();
});

describe('workerStaminaCostToNode / canWorkerReachNode', () => {
  it('is the base cost of the one-way trip from the kingdom', () => {
    expect(workerStaminaCostToNode(woods)).toBe(tripCost());
    expect(canWorkerReachNode(woods, tripCost())).toBe(true);
    expect(canWorkerReachNode(woods, tripCost() - 1)).toBe(false);
  });

  it('is unreachable when no route resolves', () => {
    vi.mocked(travelPathFrom).mockReturnValue(undefined);

    expect(workerStaminaCostToNode(woods)).toBeUndefined();
    expect(canWorkerReachNode(woods, 9999)).toBe(false);
  });

  it('routes around nodes except happenings by default, or through them for a display-only cost', () => {
    const shortcut = path.slice(0, 1);
    const routes: Partial<Record<PathNodeRule, TravelStep[]>> = {
      AvoidExceptHappenings: path,
      PassThrough: shortcut,
    };
    vi.mocked(travelPathFrom).mockImplementation(
      (_from, _to, _teleport, _ignoreGate, nodeRule) =>
        nodeRule ? routes[nodeRule] : undefined,
    );

    expect(workerStaminaCostToNode(woods)).toBe(tripCost());
    expect(workerStaminaCostToNode(woods, true, 'PassThrough')).toBe(
      travelPathBaseTotalTicks(shortcut, duchy),
    );
  });
});

describe('workerGatherAssignmentIsValid', () => {
  it('needs a discovered node that yields the item, within stamina', () => {
    seedWorker(staminaFor(tripCost()));
    seedDiscovered();

    expect(workerGatherAssignmentIsValid(workerId, 1, assignment)).toBe(true);
    expect(
      workerGatherAssignmentIsValid(workerId, 1, {
        ...assignment,
        itemId: 'gold' as ItemId,
      }),
    ).toBe(false);
  });

  it('is invalid when the trip exceeds stamina or the node is undiscovered', () => {
    seedWorker(staminaFor(tripCost() - 1));
    seedDiscovered();
    expect(workerGatherAssignmentIsValid(workerId, 1, assignment)).toBe(false);

    seedWorker(staminaFor(tripCost()));
    seedGamestate();
    expect(workerGatherAssignmentIsValid(workerId, 1, assignment)).toBe(false);
  });

  it("routes with the worker's canUseTeleports flag, around nodes except happenings", () => {
    vi.mocked(travelPathFrom).mockImplementation(
      (_from, _to, teleport, _ignoreGate, nodeRule) =>
        !teleport && nodeRule === 'AvoidExceptHappenings' ? path : undefined,
    );
    const stats = staminaFor(tripCost());

    seedWorker({ ...stats, canUseTeleports: false });
    seedDiscovered();
    expect(workerGatherAssignmentIsValid(workerId, 1, assignment)).toBe(true);

    seedWorker({ ...stats, canUseTeleports: true });
    expect(workerGatherAssignmentIsValid(workerId, 1, assignment)).toBe(false);
  });
});

describe('workerIdleReason', () => {
  const recipeId = 'ingot-recipe' as RecipeId;
  const ingotId = 'ingot' as ItemId;

  function worker(overrides: Partial<WorkerState>): WorkerState {
    return { ...defaultWorkerState(), ...overrides };
  }

  function crafting(materialsHeld: boolean): WorkerStatusCrafting {
    return { kind: 'Crafting', recipeId, ticksIntoCraft: 0, materialsHeld };
  }

  function seedRecipe(ore: number): void {
    seedContent([
      ensureItem({ id: copperId, name: 'Copper Ore' }),
      ensureItem({ id: ingotId, name: 'Ingot' }),
      ensureRecipe({
        id: recipeId,
        result: { itemId: ingotId, quantity: 1 },
        requirements: [{ itemId: copperId, quantity: 2 }],
      }),
    ]);
    seedGamestate((state) => applyMaterialDelta(state, copperId, ore));
  }

  it('is idle at the Duchy, even when stranded with a job', () => {
    expect(workerIdleReason(worker({ assignment: null }))).toBe('AtDuchy');
    expect(workerIdleReason(worker({ assignment }))).toBe('AtDuchy');
  });

  it('is busy while out on a trip', () => {
    const status = {
      kind: 'TravelingBack',
      path,
      ticksIntoStep: 0,
      carriedQuantity: 0,
    } as const;
    expect(workerIdleReason(worker({ status, assignment }))).toBeUndefined();
  });

  it('waits for materials only when storage cannot supply a unit', () => {
    seedRecipe(1);
    expect(workerIdleReason(worker({ status: crafting(false) }))).toBe(
      'WaitingForMaterials',
    );

    seedRecipe(2);
    expect(
      workerIdleReason(worker({ status: crafting(false) })),
    ).toBeUndefined();
  });

  it('is busy while holding a unit, even with empty storage', () => {
    seedRecipe(0);
    expect(
      workerIdleReason(worker({ status: crafting(true) })),
    ).toBeUndefined();
  });
});

describe('workerNodeBlockReason', () => {
  const gather: WorkerNodeBlockInput = {
    mode: 'Gather',
    routeCost: 10,
    stamina: 10,
    level: 5,
    minLevel: 5,
  };
  const combat: WorkerNodeBlockInput = {
    mode: 'Combat',
    routeCost: 10,
    stamina: 10,
    level: 5,
    requiredPower: 50,
    power: 50,
    combatSpeed: 1,
  };

  it.each([
    ['allows a gather node in level and stamina range', gather, undefined],
    ['allows a combat node with enough power', combat, undefined],
    [
      'blocks a gather node above the worker level',
      { ...gather, minLevel: 6 },
      { kind: 'Level', need: 6 },
    ],
    [
      'blocks a combat node with no combat level',
      { ...combat, requiredPower: undefined },
      { kind: 'CannotFight' },
    ],
    [
      'blocks combat for a worker with no combat speed',
      { ...combat, combatSpeed: 0 },
      { kind: 'CannotFight' },
    ],
    [
      'blocks a combat node above the worker power',
      { ...combat, power: 49 },
      { kind: 'Power', need: 50, have: 49 },
    ],
    [
      'blocks a node with no worker route',
      { ...gather, routeCost: undefined },
      { kind: 'NoRoute' },
    ],
    [
      'blocks a node past the worker stamina',
      { ...gather, routeCost: 11 },
      { kind: 'Stamina', need: 11, have: 10 },
    ],
    [
      'names the skill gap before the route',
      { ...combat, power: 1, routeCost: undefined },
      { kind: 'Power', need: 50, have: 1 },
    ],
  ])('%s', (_title, input, expected) => {
    expect(workerNodeBlockReason(input)).toEqual(expected);
  });
});

describe('workerMaterialOptionsFrom', () => {
  const ironId = 'iron-ore' as ItemId;
  const noRoute = { kind: 'NoRoute' } as const;
  const tooFar = { kind: 'Stamina', need: 30, have: 10 } as const;

  function node(
    nodeName: string,
    staminaCost?: number,
    blockReason?: WorkerMaterialSourceNode['blockReason'],
  ): WorkerMaterialSourceNode {
    return { nodeName, staminaCost, disabled: !!blockReason, blockReason };
  }

  it('lists each material once with every node that has it, cheapest first', () => {
    const options = workerMaterialOptionsFrom(
      [node('Far', 20), node('Near', 5)],
      { Far: [copperId, ironId], Near: [copperId] },
    );

    expect(options).toEqual([
      {
        itemId: copperId,
        nodeNames: ['Near', 'Far'],
        disabled: false,
        blockReason: undefined,
      },
      {
        itemId: ironId,
        nodeNames: ['Far'],
        disabled: false,
        blockReason: undefined,
      },
    ]);
  });

  it('stays enabled while any source is enabled', () => {
    const [option] = workerMaterialOptionsFrom(
      [node('Near', 5, tooFar), node('Far', 20)],
      { Near: [copperId], Far: [copperId] },
    );

    expect(option.disabled).toBe(false);
    expect(option.blockReason).toBeUndefined();
  });

  it('takes the cheapest source reason when every source is blocked, unrouted last', () => {
    const [option] = workerMaterialOptionsFrom(
      [node('Lost', undefined, noRoute), node('Far', 30, tooFar)],
      { Lost: [copperId], Far: [copperId] },
    );

    expect(option.disabled).toBe(true);
    expect(option.nodeNames).toEqual(['Far', 'Lost']);
    expect(option.blockReason).toEqual(tooFar);
  });
});
