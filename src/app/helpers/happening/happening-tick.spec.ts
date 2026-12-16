import { HAPPENING_ROLL_INTERVAL_TICKS } from '@helpers/config';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureHappening } from '@helpers/content/ensure-happening';
import { ensureRegion } from '@helpers/content/ensure-region';
import { happeningResolveInState } from '@helpers/happening/happening-slot';
import { happeningsProcessTick } from '@helpers/happening/happening-tick';
import { happeningsState, updateGamestate } from '@helpers/state-game';
import type {
  Combat,
  EncounterId,
  GameState,
  HappeningContent,
  HappeningId,
  ItemId,
  RegionId,
  WorldNodeEntry,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';
import { locationOf, seedWorldNodes } from '@/testing/world';

const encounter = ensureEncounter({
  id: 'wolf' as EncounterId,
  name: 'Wolf',
});

function happening(
  id: string,
  edit: Partial<HappeningContent> = {},
): HappeningContent {
  return ensureHappening({
    id: id as HappeningId,
    name: id,
    sprite: '0001',
    encounterId: encounter.id,
    maps: ['TestMap'],
    ...edit,
  });
}

let slots: Record<string, WorldNodeEntry>;

function seedWorld(cap: number, happenings: HappeningContent[]): void {
  seedContent([
    encounter,
    ensureRegion({
      id: 'test' as RegionId,
      name: 'Test',
      mapName: 'TestMap',
      happeningCap: cap,
    }),
    ...happenings,
  ]);
  slots = seedWorldNodes([
    { name: 'Home', type: 'Kingdom', x: 0 },
    { name: 'A', type: 'RandomEvent', x: 2 },
    { name: 'B', type: 'RandomEvent', x: 4 },
    { name: 'C', type: 'RandomEvent', x: 6 },
  ]);
}

function seed(now: number, edit: (state: GameState) => void = () => {}) {
  seedGamestate((state) => {
    state.clock.numTicks = now;
    state.world.currentLocation = locationOf(slots['Home']);
    state.discoveredMaps = { TestMap: { foundAt: 1 } };
    state.happenings.firstVisitDoneMaps = { TestMap: { foundAt: 1 } };
    edit(state);
  });
}

function activeIds(): string[] {
  return Object.values(happeningsState().active).map((a) => a.happeningId);
}

describe('happeningsProcessTick', () => {
  beforeEach(() => seedWorld(3, [happening('timed')]));

  it('seeds the first roll without spawning anything', () => {
    seed(1000);
    inTick(happeningsProcessTick);

    expect(activeIds()).toEqual([]);
    expect(happeningsState().nextRollTick).toBe(
      1000 + HAPPENING_ROLL_INTERVAL_TICKS,
    );
  });

  it('rolls from the timed pool once due, catching up from a stale tick', () => {
    seed(1000, (state) => (state.happenings.nextRollTick = 10));
    inTick(happeningsProcessTick);

    expect(activeIds()).toEqual(['timed']);
    expect(happeningsState().nextRollTick).toBe(
      1000 + HAPPENING_ROLL_INTERVAL_TICKS,
    );
  });

  it('never spawns on an unvisited map', () => {
    seed(1000, (state) => {
      state.discoveredMaps = {};
      state.happenings.nextRollTick = 10;
    });
    inTick(happeningsProcessTick);

    expect(activeIds()).toEqual([]);
  });

  it('skips the slot the party stands on', () => {
    seedWorld(3, [happening('timed'), happening('b'), happening('c')]);
    seed(1000, (state) => {
      state.world.currentLocation = locationOf(slots['A']);
      state.happenings.active[slots['B'].nodeName] = {
        happeningId: 'b' as HappeningId,
        spawnedAtTick: 0,
      };
      state.happenings.active[slots['C'].nodeName] = {
        happeningId: 'c' as HappeningId,
        spawnedAtTick: 0,
      };
      state.happenings.nextRollTick = 10;
    });
    inTick(happeningsProcessTick);

    expect(activeIds()).toEqual(['b', 'c']);
  });
});

describe('first visit', () => {
  it('places two candidates on a newly visited map and marks it done', () => {
    seedWorld(
      3,
      ['a', 'b', 'c'].map((id) => happening(id, { firstVisit: true })),
    );
    seed(1000, (state) => (state.happenings.firstVisitDoneMaps = {}));
    inTick(happeningsProcessTick);

    expect(activeIds()).toHaveLength(2);
    expect(happeningsState().firstVisitDoneMaps['TestMap']).toBeDefined();
  });

  it("doesn't spend a pick on a candidate with no free slot", () => {
    seedWorld(3, []);
    seedWorld(3, [
      happening('a', { firstVisit: true, slotNames: [slots['A'].nodeName] }),
      happening('b', { firstVisit: true }),
      happening('c', { firstVisit: true }),
    ]);
    seed(1000, (state) => {
      state.happenings.firstVisitDoneMaps = {};
      state.world.currentLocation = locationOf(slots['A']);
    });
    inTick(happeningsProcessTick);

    expect(new Set(activeIds())).toEqual(new Set(['b', 'c']));
  });

  it('stops at the map cap', () => {
    seedWorld(
      1,
      ['a', 'b', 'c'].map((id) => happening(id, { firstVisit: true })),
    );
    seed(1000, (state) => (state.happenings.firstVisitDoneMaps = {}));
    inTick(happeningsProcessTick);

    expect(activeIds()).toHaveLength(1);
  });
});

describe('triggered', () => {
  const trigger = happening('trigger', {
    spawnConditions: [{ kind: 'VisitMap', mapName: 'OtherMap' }],
  });

  it('waits for its spawn conditions, then spawns at once', () => {
    seedWorld(3, [trigger]);
    seed(1000);
    inTick(happeningsProcessTick);
    expect(activeIds()).toEqual([]);

    seed(1000, (state) => {
      state.discoveredMaps['OtherMap'] = { foundAt: 1 };
    });
    inTick(happeningsProcessTick);
    expect(activeIds()).toEqual(['trigger']);
  });

  it('ignores the map cap', () => {
    seedWorld(1, [trigger, happening('other')]);
    seed(1000, (state) => {
      state.discoveredMaps['OtherMap'] = { foundAt: 1 };
      state.happenings.active['A'] = {
        happeningId: 'other' as HappeningId,
        spawnedAtTick: 0,
      };
    });
    inTick(happeningsProcessTick);

    expect(activeIds()).toContain('trigger');
  });

  function fillSlots(
    state: GameState,
    occupants: Record<string, string>,
  ): void {
    Object.entries(occupants).forEach(([slot, id]) => {
      state.happenings.active[slots[slot].nodeName] = {
        happeningId: id as HappeningId,
        spawnedAtTick: 990,
      };
    });
  }

  it('sends a pool happening back to the pool when the map is full', () => {
    seedWorld(3, [
      trigger,
      happening('pool', { lifetime: 100, poolCooldown: 500 }),
    ]);
    seed(1000, (state) => {
      state.discoveredMaps['OtherMap'] = { foundAt: 1 };
      fillSlots(state, { A: 'pool', B: 'pool', C: 'pool' });
    });
    inTick(happeningsProcessTick);

    expect(activeIds()).toContain('trigger');
    expect(activeIds().filter((id) => id === 'pool')).toHaveLength(2);
    expect(happeningsState().cooldownUntil['pool' as HappeningId]).toBe(1500);
  });

  it('never pushes out a triggered happening, one that stays until resolved, or a held slot', () => {
    const otherTrigger = happening('otherTrigger', {
      lifetime: 100,
      spawnConditions: [{ kind: 'VisitMap', mapName: 'OtherMap' }],
    });
    seedWorld(3, [
      trigger,
      otherTrigger,
      happening('choiceFight', { maps: [], lifetime: 0 }),
      happening('pool', { lifetime: 100 }),
    ]);
    seed(1000, (state) => {
      state.discoveredMaps['OtherMap'] = { foundAt: 1 };
      fillSlots(state, { A: 'otherTrigger', B: 'choiceFight', C: 'pool' });
      state.world.combat = { locationName: slots['C'].nodeName } as Combat;
    });
    inTick(happeningsProcessTick);

    expect(activeIds()).not.toContain('trigger');
    expect(activeIds()).toContain('pool');
  });

  it('can run a flag chain again once its follow-up clears the flag', () => {
    const owner = happening('owner', {
      onResolve: 'ReturnToPool',
      clearFlags: ['helped'],
      spawnConditions: [{ kind: 'HappeningFlag', flag: 'helped' }],
    });
    const setFlag = () =>
      inTick(() =>
        updateGamestate((state) => {
          state.happenings.flags['helped'] = { foundAt: 1 };
          return state;
        }),
      );
    seedWorld(3, [owner]);
    seed(1000);

    void setFlag();
    inTick(happeningsProcessTick);
    const [slotName] = Object.keys(happeningsState().active);
    expect(activeIds()).toEqual(['owner']);

    inTick(() =>
      updateGamestate((state) => {
        happeningResolveInState(state, slotName);
        return state;
      }),
    );
    inTick(happeningsProcessTick);
    expect(activeIds()).toEqual([]);

    void setFlag();
    inTick(happeningsProcessTick);
    expect(activeIds()).toEqual(['owner']);
  });

  describe('in place', () => {
    // Has a map, so a non-in-place spawn would land in a free slot.
    const follower = happening('follower', {
      spawnInPlace: true,
      spawnConditions: [{ kind: 'HappeningFlag', flag: 'helped' }],
    });

    function seedFlag(edit: (state: GameState) => void = () => {}): void {
      seedWorld(3, [follower, happening('other')]);
      seed(1000, (state) => {
        state.world.currentLocation = locationOf(slots['B']);
        state.happenings.flags['helped'] = { foundAt: 1 };
        state.happenings.flagSlots['helped'] = slots['B'].nodeName;
        edit(state);
      });
    }

    it("spawns in its flag's slot, under the party", () => {
      seedFlag();
      inTick(happeningsProcessTick);

      expect(happeningsState().active[slots['B'].nodeName]?.happeningId).toBe(
        'follower',
      );
    });

    it('falls back to any slot once its place no longer exists', () => {
      seedFlag((state) => delete state.happenings.flagSlots['helped']);
      inTick(happeningsProcessTick);

      expect(activeIds()).toContain('follower');
    });

    it('waits for that slot instead of spawning elsewhere', () => {
      seedFlag((state) => {
        state.happenings.active[slots['B'].nodeName] = {
          happeningId: 'other' as HappeningId,
          spawnedAtTick: 0,
        };
      });
      inTick(happeningsProcessTick);

      expect(activeIds()).not.toContain('follower');
    });
  });
});

describe('expiry', () => {
  function seedExpiring(
    onExpire: HappeningContent['onExpire'],
    edit: (state: GameState) => void = () => {},
  ) {
    seedWorld(3, [happening('brief', { lifetime: 10, onExpire })]);
    seed(1000, (state) => {
      state.happenings.nextRollTick = 10;
      state.happenings.active[slots['A'].nodeName] = {
        happeningId: 'brief' as HappeningId,
        spawnedAtTick: 900,
      };
      edit(state);
    });
    inTick(happeningsProcessTick);
  }

  it('removes a Remove happening for the run', () => {
    seedExpiring('Remove');
    expect(activeIds()).toEqual([]);
    expect(happeningsState().removed['brief' as HappeningId]).toBeDefined();
  });

  it('frees a ReturnToPool happening without rerolling it the same tick', () => {
    seedExpiring('ReturnToPool');
    expect(activeIds()).toEqual([]);
    expect(happeningsState().removed['brief' as HappeningId]).toBeUndefined();
  });

  it('starts the poolCooldown of a happening that times out', () => {
    seedWorld(3, [
      happening('brief', {
        lifetime: 10,
        onExpire: 'ReturnToPool',
        poolCooldown: 50,
      }),
    ]);
    seed(1000, (state) => {
      state.happenings.active[slots['A'].nodeName] = {
        happeningId: 'brief' as HappeningId,
        spawnedAtTick: 900,
      };
    });
    inTick(happeningsProcessTick);

    expect(happeningsState().cooldownUntil['brief' as HappeningId]).toBe(1050);
  });

  it('clears its clearFlags when it times out', () => {
    seedWorld(3, [
      happening('brief', { lifetime: 10, clearFlags: ['helped'] }),
    ]);
    seed(1000, (state) => {
      state.happenings.flags['helped'] = { foundAt: 1 };
      state.happenings.flagSlots['helped'] = slots['A'].nodeName;
      state.happenings.active[slots['A'].nodeName] = {
        happeningId: 'brief' as HappeningId,
        spawnedAtTick: 900,
      };
    });
    inTick(happeningsProcessTick);

    expect(happeningsState().flags['helped']).toBeUndefined();
    expect(happeningsState().flagSlots['helped']).toBeUndefined();
  });

  it.each<[string, { edit: (state: GameState) => void }]>([
    [
      'waits while the party is fighting there',
      {
        edit: (state) => {
          state.world.combat = { locationName: slots['A'].nodeName } as Combat;
        },
      },
    ],
    [
      'waits while the party stands on it',
      {
        edit: (state) => {
          state.world.currentLocation = locationOf(slots['A']);
        },
      },
    ],
    [
      'waits while the party is travelling to it',
      {
        edit: (state) => {
          state.world.travel.destinationNodeName = slots['A'].nodeName;
        },
      },
    ],
  ])('%s', (_title, { edit }) => {
    seedExpiring('Remove', edit);
    expect(activeIds()).toEqual(['brief']);
  });

  it('returns a merchant to the pool once its unlock no longer holds', () => {
    seedWorld(3, [
      happening('buyer', {
        kind: 'Exchange',
        unlockConditions: [
          { kind: 'OwnItem', itemId: 'key' as ItemId, quantity: 1 },
        ],
      }),
    ]);
    seed(1000, (state) => {
      state.happenings.active[slots['A'].nodeName] = {
        happeningId: 'buyer' as HappeningId,
        spawnedAtTick: 900,
      };
    });
    inTick(happeningsProcessTick);

    expect(activeIds()).toEqual([]);
    expect(happeningsState().removed['buyer' as HappeningId]).toBeUndefined();
  });
});
