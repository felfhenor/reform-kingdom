import { computed } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

// test-setup.ts fakes `computed` with a non-memoizing function, which can't verify reactivity.
vi.unmock('@angular/core');

vi.mock('@felfhenor/core', async (importOriginal) =>
  (await import('@/testing/core')).coreMock(importOriginal),
);

import {
  activeAstralProjectorSpellsState,
  armoryState,
  bestiaryState,
  collectiblesState,
  discoveredCaravansState,
  discoveredEquipmentState,
  discoveredMaterialsState,
  discoveredRecipesState,
  discoveredWorkersState,
  gamestate,
  gamestateFreezeSubtree,
  gamestateSetAutoFreeze,
  gamestateTickEnd,
  gamestateTickStart,
  gatherNodeLevelsState,
  globalEffectsState,
  globalEffectSumsState,
  lootFiltersState,
  materialsState,
  outpostsState,
  shrinesState,
  tradeskillsState,
  tutorialsState,
  updateGamestate,
  visitedWorldNodesState,
  workersState,
  worldAutoModeState,
  worldCaravansState,
  worldCombatState,
  worldCommissionsState,
  worldCurrentLocationState,
  worldDiscoveriesState,
  worldExploreRandomState,
  worldGatheringState,
  worldHomeNodeNameState,
  worldPartyState,
  worldTownsState,
  worldTravelState,
} from '@helpers/state-game';
import { defaultWorkerState } from '@helpers/worker/worker-progression';
import type { GameState, WorkerId } from '@interfaces';

import { buildCombat } from '@/testing/builders';
import { seedGamestate, storedSave } from '@/testing/gamestate';

const WORKER_ID = 'weaver-nell' as WorkerId;

function seedState(): GameState {
  return seedGamestate(
    (state) => (state.workers = { [WORKER_ID]: defaultWorkerState() }),
  );
}

function setLevelViaTick(level: number): void {
  gamestateTickStart();
  updateGamestate((state) => {
    state.workers[WORKER_ID].level = level;
    return state;
  });
  gamestateTickEnd();
}

describe('a tick left open by a failed subsystem', () => {
  afterEach(() => gamestateTickEnd());

  it('does not notify dependents of a non-tick update until the tick is closed', async () => {
    seedState();
    const level = computed(() => workersState()[WORKER_ID].level);
    expect(level()).toBe(1);

    gamestateTickStart();
    await updateGamestate((state) => {
      state.workers[WORKER_ID].level = 3;
      return state;
    });
    expect(level()).toBe(1);

    gamestateTickEnd();
    expect(level()).toBe(3);
  });

  it('commits the top-level writes made before the failure when closed', () => {
    seedState();
    const level = computed(() => workersState()[WORKER_ID].level);
    expect(level()).toBe(1);

    gamestateTickStart();
    updateGamestate((state) => {
      state.workers[WORKER_ID].level = 9;
      return state;
    });
    gamestateTickEnd();

    expect(level()).toBe(9);
    expect(gamestate().workers[WORKER_ID].level).toBe(9);
  });

  it('discards the writes of a callback that throws, keeping earlier ones', async () => {
    seedState();
    const level = computed(() => workersState()[WORKER_ID].level);
    level();

    gamestateTickStart();
    updateGamestate((state) => {
      state.workers[WORKER_ID].level = 4;
      return state;
    });
    await expect(
      updateGamestate((state) => {
        state.workers[WORKER_ID].level = 99;
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    gamestateTickEnd();

    expect(level()).toBe(4);
  });

  it('lets later non-tick updates commit and notify once the tick is closed', async () => {
    seedState();
    const level = computed(() => workersState()[WORKER_ID].level);
    expect(level()).toBe(1);

    gamestateTickStart();
    gamestateTickEnd();
    await updateGamestate((state) => {
      state.workers[WORKER_ID].level = 3;
      return state;
    });

    expect(level()).toBe(3);
  });
});

describe('workersState', () => {
  afterEach(() => gamestateTickEnd());

  it('returns the committed slice outside a tick', () => {
    const state = seedState();

    expect(workersState()).toBe(state.workers);
  });

  it('notifies a dependent computed after a non-tick update', async () => {
    seedState();
    const level = computed(() => workersState()[WORKER_ID].level);
    expect(level()).toBe(1);

    await updateGamestate((state) => {
      state.workers[WORKER_ID].level = 3;
      return state;
    });

    expect(level()).toBe(3);
  });

  it('keeps an untouched slice by reference across a non-tick update', async () => {
    const state = seedState();
    const rootBefore = gamestate();

    await updateGamestate((draft) => {
      draft.lootFilters = { ...draft.lootFilters };
      return draft;
    });

    expect(workersState()).toBe(state.workers);
    expect(gamestate()).not.toBe(rootBefore);
  });

  it('does not re-evaluate a slice consumer when a non-tick update touches another key', async () => {
    seedState();
    let evaluations = 0;
    const level = computed(() => {
      evaluations += 1;
      return workersState()[WORKER_ID].level;
    });
    level();
    const before = evaluations;

    await updateGamestate((draft) => {
      draft.lootFilters = { ...draft.lootFilters };
      return draft;
    });
    level();

    expect(evaluations).toBe(before);
  });

  it('returns the in-flight draft mid-tick', () => {
    seedState();

    gamestateTickStart();
    updateGamestate((state) => {
      state.workers[WORKER_ID].level = 9;
      return state;
    });

    expect(workersState()[WORKER_ID].level).toBe(9);
  });

  it('notifies a dependent computed when a tick replaces the slice', () => {
    seedState();
    const level = computed(() => workersState()[WORKER_ID].level);
    expect(level()).toBe(1);

    setLevelViaTick(5);

    expect(level()).toBe(5);
  });

  it('keeps a computed first evaluated mid-tick reactive after the tick ends', () => {
    seedState();

    gamestateTickStart();
    const level = computed(() => workersState()[WORKER_ID].level);
    expect(level()).toBe(1);
    updateGamestate((state) => {
      state.workers[WORKER_ID].level = 4;
      return state;
    });
    gamestateTickEnd();

    expect(level()).toBe(4);
  });

  it('does not notify dependents when a tick leaves the slice untouched', () => {
    seedState();
    let evaluations = 0;
    const count = computed(() => {
      evaluations += 1;
      return Object.keys(workersState()).length;
    });
    const downstream = computed(() => count() * 2);
    downstream();
    const before = evaluations;

    gamestateTickStart();
    updateGamestate((state) => {
      state.clock.numTicks += 1;
      return state;
    });
    gamestateTickEnd();
    downstream();

    expect(evaluations).toBe(before);
    expect(downstream()).toBe(2);
  });

  it('exposes the discoveredWorkers slice', () => {
    const state = seedGamestate(
      (state) => (state.discoveredWorkers = { [WORKER_ID]: { foundAt: 1 } }),
    );

    expect(discoveredWorkersState()).toBe(state.discoveredWorkers);
  });

  it.each([
    ['materials', materialsState],
    ['discoveredMaterials', discoveredMaterialsState],
    ['collectibles', collectiblesState],
    ['discoveredEquipment', discoveredEquipmentState],
    ['discoveredRecipes', discoveredRecipesState],
    ['discoveredCaravans', discoveredCaravansState],
    ['visitedWorldNodes', visitedWorldNodesState],
    ['gatherNodeLevels', gatherNodeLevelsState],
    ['worldDiscoveries', worldDiscoveriesState],
    ['bestiary', bestiaryState],
    ['tradeskills', tradeskillsState],
    ['shrines', shrinesState],
    ['outposts', outpostsState],
    ['tutorials', tutorialsState],
    ['lootFilters', lootFiltersState],
    ['armory', armoryState],
    ['globalEffects', globalEffectsState],
    ['globalEffectSums', globalEffectSumsState],
    ['activeAstralProjectorSpells', activeAstralProjectorSpellsState],
  ] as const)('exposes the %s slice', (key, selector) => {
    const state = seedState();

    expect(selector()).toBe(state[key]);
  });

  it.each([
    ['party', worldPartyState],
    ['combat', worldCombatState],
    ['currentLocation', worldCurrentLocationState],
    ['travel', worldTravelState],
    ['gathering', worldGatheringState],
    ['autoMode', worldAutoModeState],
    ['exploreRandom', worldExploreRandomState],
    ['homeNodeName', worldHomeNodeNameState],
    ['caravans', worldCaravansState],
    ['commissions', worldCommissionsState],
    ['towns', worldTownsState],
  ] as const)('exposes the world.%s slice', (key, selector) => {
    const state = seedState();

    expect(selector()).toBe(state.world[key]);
  });

  it('notifies a world sub-slice consumer after an in-tick leaf reassignment', () => {
    seedState();
    const status = computed(() => worldTravelState().status);
    expect(status()).toBe('Idle');

    gamestateTickStart();
    updateGamestate((state) => {
      state.world.travel = {
        status: 'Traveling',
        destinationNodeName: 'Somewhere',
        path: [],
        ticksIntoStep: 0,
      };
      return state;
    });
    gamestateTickEnd();

    expect(status()).toBe('Traveling');
  });

  it('does not re-evaluate a world sub-slice consumer when a sibling leaf changes', () => {
    seedState();
    let evaluations = 0;
    const status = computed(() => {
      evaluations += 1;
      return worldTravelState().status;
    });
    const downstream = computed(() => status().length);
    downstream();
    const before = evaluations;

    gamestateTickStart();
    updateGamestate((state) => {
      state.world.gathering.ticksIntoGather = 9;
      return state;
    });
    gamestateTickEnd();
    downstream();

    expect(evaluations).toBe(before);
  });
});

describe('updateGamestate with Immer drafts', () => {
  afterEach(() => gamestateTickEnd());

  it('lets a callback mutate the draft in place and commits a new state', async () => {
    const state = seedState();

    await updateGamestate((draft) => {
      draft.workers[WORKER_ID].level = 7;
      return draft;
    });

    expect(gamestate().workers[WORKER_ID].level).toBe(7);
    expect(state.workers[WORKER_ID].level).toBe(1);
    expect(workersState()).not.toBe(state.workers);
  });

  it('freezes committed state so a stray in-place write throws', async () => {
    seedState();

    await updateGamestate((draft) => {
      draft.workers[WORKER_ID].level = 7;
      return draft;
    });

    expect(() => {
      gamestate().workers[WORKER_ID].level = 9;
    }).toThrow();
  });

  it('shows a callback its own earlier writes through gamestate() and slice selectors', async () => {
    seedState();
    let seenByGamestate = 0;
    let seenBySelector = 0;

    await updateGamestate((draft) => {
      draft.workers[WORKER_ID].level = 5;
      seenByGamestate = gamestate().workers[WORKER_ID].level;
      seenBySelector = workersState()[WORKER_ID].level;
      return draft;
    });

    expect(seenByGamestate).toBe(5);
    expect(seenBySelector).toBe(5);
  });

  it('joins a nested in-tick update into the running callback', () => {
    seedState();

    gamestateTickStart();
    updateGamestate((draft) => {
      draft.workers[WORKER_ID].level = 3;
      updateGamestate((inner) => {
        inner.workers[WORKER_ID].level += 1;
        return inner;
      });
      return draft;
    });
    gamestateTickEnd();

    expect(gamestate().workers[WORKER_ID].level).toBe(4);
  });

  it('saves a non-tick update', async () => {
    seedState();

    await updateGamestate((draft) => {
      draft.workers[WORKER_ID].level = 6;
      return draft;
    });

    expect(storedSave().workers[WORKER_ID].level).toBe(6);
  });

  it('defers a non-tick update until the scheduler yields', async () => {
    seedState();

    const pending = updateGamestate((draft) => {
      draft.workers[WORKER_ID].level = 6;
      return draft;
    });
    expect(gamestate().workers[WORKER_ID].level).toBe(1);

    await pending;
    expect(gamestate().workers[WORKER_ID].level).toBe(6);
  });

  it('applies a non-tick update that resumes after a tick opened to that tick', async () => {
    seedState();

    const pending = updateGamestate((draft) => {
      draft.workers[WORKER_ID].level = 6;
      return draft;
    });
    gamestateTickStart();
    await pending;
    gamestateTickEnd();

    expect(gamestate().workers[WORKER_ID].level).toBe(6);
  });

  it('keeps the previous state when a callback returns nothing', async () => {
    const state = seedState();

    await updateGamestate((draft) => {
      draft.workers[WORKER_ID].level = 8;
      return undefined as unknown as GameState;
    });

    expect(gamestate().workers[WORKER_ID].level).toBe(1);
    expect(workersState()).toBe(state.workers);
  });
});

describe('gamestateFreezeSubtree', () => {
  afterEach(() => gamestateSetAutoFreeze(true));

  it('freezes the whole subtree while Immer auto-freezes', () => {
    const subtree = gamestateFreezeSubtree({ inner: { hp: 1 } });

    expect(Object.isFrozen(subtree)).toBe(true);
    expect(Object.isFrozen(subtree.inner)).toBe(true);
  });

  it('freezes only the root once auto-freeze is off', () => {
    gamestateSetAutoFreeze(false);
    const subtree = gamestateFreezeSubtree({ inner: { hp: 1 } });

    expect(Object.isFrozen(subtree)).toBe(true);
    expect(Object.isFrozen(subtree.inner)).toBe(false);
  });

  it('commits a frozen subtree through updateGamestate', () => {
    gamestateSetAutoFreeze(false);
    const combat = gamestateFreezeSubtree(buildCombat());

    gamestateTickStart();
    updateGamestate((state) => {
      state.world.combat = combat;
      return state;
    });
    gamestateTickEnd();

    expect(worldCombatState()).toBe(combat);
  });
});
