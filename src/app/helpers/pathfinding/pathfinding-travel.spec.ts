import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/hero/travel-cost');

import { ledgerMark } from '@felfhenor/core';
import { OUTPOST_TELEPORT_LEVEL } from '@helpers/config';
import { ensureCollectibleGate } from '@helpers/content/ensure-collectiblegate';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureHappening } from '@helpers/content/ensure-happening';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import { ensureNodeOverride } from '@helpers/content/ensure-nodeoverride';
import {
  travelPathTotalTicks,
  travelStepTicksCost,
} from '@helpers/hero/travel-cost';
import { applyCollectibleGrant } from '@helpers/item/collectibles';
import {
  travelPathFrom,
  travelPathThroughNodesTo,
  travelPathTo,
  travelRouteTo,
} from '@helpers/pathfinding/pathfinding-travel';
import type {
  CollectibleGateId,
  CollectibleId,
  CurrentLocation,
  EncounterId,
  GameState,
  HappeningId,
  NodeOverrideId,
  WorldNodeType,
} from '@interfaces';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

// Route selection must never use buff-aware costs, so any call fails the test.
beforeEach(() => {
  vi.resetAllMocks();
  const boostedCostUsed = () => {
    throw new Error('route selection used a buff-aware travel cost');
  };
  vi.mocked(travelStepTicksCost).mockImplementation(boostedCostUsed);
  vi.mocked(travelPathTotalTicks).mockImplementation(boostedCostUsed);
});

function standAt(location: CurrentLocation) {
  return seedGamestate((state) => (state.world.currentLocation = location));
}

function carrina(x: number, y: number) {
  return { mapName: 'Carrina', x, y };
}
function carrinaMove(x: number, y: number) {
  return {
    kind: 'Move',
    ...carrina(x, y),
  };
}

function node(
  name: string,
  mapName: string,
  x: number,
  y: number,
  type: WorldNodeType = 'ExploreNode',
) {
  return { name, type, mapName, x, y };
}

function teleportOut(name: string, mapName: string, x: number, toTag: string) {
  return {
    ...node(name, mapName, x, 0, 'TeleportNode'),
    properties: [{ name: 'toTag', type: 'string', value: toTag }],
  };
}

function teleportIn(name: string, mapName: string, x: number, tag: string) {
  return {
    ...node(name, mapName, x, 0, 'TeleportNode'),
    properties: [{ name: 'tag', type: 'string', value: tag }],
  };
}

const fiveByFive = { width: 5, height: 5 };

function lockBehindCollectible(...names: string[]): void {
  seedContent(
    names.map((name) =>
      ensureNodeOverride({
        id: name as NodeOverrideId,
        name,
        invisibleUntilCollectibleIdsFound: ['key' as CollectibleId],
      }),
    ),
  );
}

describe('travelRouteTo', () => {
  const toll = ensureHappening({ id: 'toll' as HappeningId, name: 'Toll' });

  function seedTollMap(occupied: boolean, onSlot = false): string {
    seedContent([toll]);
    const slot = seedWorldNodes(
      [
        node('Slot', 'Carrina', 1, 1, 'RandomEvent'),
        node('Behind', 'Carrina', 2, 1),
        node('Front', 'Carrina', 0, 0),
      ],
      [],
      {
        Carrina: {
          width: 3,
          height: 3,
          denseTiles: [carrina(1, 0), carrina(1, 2)],
        },
      },
    )['Slot'].nodeName;
    seedGamestate((state) => {
      state.world.currentLocation = onSlot ? carrina(1, 1) : carrina(0, 1);
      state.happenings.toll = { slotName: slot, from: carrina(0, 1) };
      if (occupied) {
        state.happenings.active[slot] = {
          happeningId: toll.id,
          spawnedAtTick: 0,
        };
      }
    });
    return slot;
  }

  it('walks over an empty slot to the destination', () => {
    seedTollMap(false);

    expect(travelRouteTo('Behind')).toEqual({
      nodeName: 'Behind',
      path: [carrinaMove(1, 1), carrinaMove(2, 1)],
    });
  });

  it('stops at a happening that walls off the only route', () => {
    const slot = seedTollMap(true);

    expect(travelRouteTo('Behind')).toEqual({
      nodeName: slot,
      path: [carrinaMove(1, 1)],
      blockedBy: slot,
    });
  });

  describe('standing on an unresolved happening', () => {
    it('can go back the way it came', () => {
      seedTollMap(true, true);

      expect(travelRouteTo('Front')).toEqual({
        nodeName: 'Front',
        path: [carrinaMove(0, 1), carrinaMove(0, 0)],
      });
    });

    it("can't go on past it", () => {
      const slot = seedTollMap(true, true);

      expect(travelRouteTo('Behind')).toEqual({
        nodeName: slot,
        path: [],
        blockedBy: slot,
      });
    });

    it('goes on once it is resolved', () => {
      seedTollMap(false, true);

      expect(travelRouteTo('Behind')?.path).toEqual([carrinaMove(2, 1)]);
    });
  });

  it("doesn't stop at a happening for Auto Mode", () => {
    seedTollMap(true);

    expect(travelRouteTo('Behind', false)).toBeUndefined();
  });

  it('walks through a node with nothing to clear and stops at the unbeaten one past it', () => {
    seedWorldNodes(
      [
        node('Camp', 'Carrina', 1, 1, 'Trainer'),
        node('Gate', 'Carrina', 2, 1),
        node('Behind', 'Carrina', 3, 1),
      ],
      [],
      {
        Carrina: {
          width: 4,
          height: 3,
          denseTiles: [
            carrina(1, 0),
            carrina(1, 2),
            carrina(2, 0),
            carrina(2, 2),
          ],
        },
      },
    );
    standAt(carrina(0, 1));

    expect(travelRouteTo('Behind')).toEqual({
      nodeName: 'Gate',
      path: [carrinaMove(1, 1), carrinaMove(2, 1)],
      blockedBy: 'Gate',
    });
  });

  describe('a hop landing walled in behind an encounter node', () => {
    const relic = 'relic' as CollectibleId;

    function seedWalledLanding(
      edit: (state: GameState) => void = () => {},
    ): void {
      seedContent([
        ensureEncounter({
          id: 'Gate' as EncounterId,
          name: 'Gate',
          completionRewards: [
            ensureDroppedReward({ collectibleId: relic, chance: 100 }),
          ],
        }),
      ]);
      seedWorldNodes(
        [
          teleportOut('Carrina Path', 'Felway', 0, 'to-carrina'),
          { ...teleportIn('Felway Path', 'Carrina', 0, 'to-carrina'), y: 1 },
          node('Gate', 'Carrina', 1, 1),
          node('Behind', 'Carrina', 2, 1),
        ],
        [],
        {
          Felway: { width: 3, height: 1 },
          Carrina: {
            width: 3,
            height: 3,
            denseTiles: [carrina(1, 0), carrina(1, 2)],
          },
        },
      );
      seedGamestate((state) => {
        state.world.currentLocation = { mapName: 'Felway', x: 2, y: 0 };
        edit(state);
      });
    }

    const toGate = [
      { kind: 'Move', mapName: 'Felway', x: 1, y: 0 },
      { kind: 'Move', mapName: 'Felway', x: 0, y: 0 },
      { kind: 'Teleport', ...carrina(0, 1) },
      carrinaMove(1, 1),
    ];

    it.each([
      [
        'walks through it once won, even if nothing dropped',
        (state: GameState) => ledgerMark(state.clearedWorldNodes, 'Gate'),
      ],
      [
        'walks through it once its clear reward is found',
        (state: GameState) => applyCollectibleGrant(state, relic, 1),
      ],
    ])('%s', (_title, edit) => {
      seedWalledLanding(edit);

      expect(travelRouteTo('Behind')).toEqual({
        nodeName: 'Behind',
        path: [...toGate, carrinaMove(2, 1)],
      });
    });

    it.each([
      ['stops at it while unbeaten', true],
      ['stops at it while unbeaten in Auto Mode', false],
    ])('%s', (_title, stopAtHappenings) => {
      seedWalledLanding();

      expect(travelRouteTo('Behind', stopAtHappenings)).toEqual({
        nodeName: 'Gate',
        path: toGate,
        blockedBy: 'Gate',
      });
    });
  });
});

describe('travelPathTo', () => {
  it('returns an empty path when already at the destination', () => {
    seedWorldNodes([node('Field Ruins', 'Carrina', 2, 2)], [], {
      Carrina: fiveByFive,
    });
    standAt(carrina(2, 2));

    expect(travelPathTo('Field Ruins')).toEqual([]);
  });

  it('returns an in-map Move path on an open grid', () => {
    seedWorldNodes([node('Field Ruins', 'Carrina', 2, 0)], [], {
      Carrina: fiveByFive,
    });
    standAt(carrina(0, 0));

    expect(travelPathTo('Field Ruins')).toEqual([
      { kind: 'Move', mapName: 'Carrina', x: 1, y: 0 },
      { kind: 'Move', mapName: 'Carrina', x: 2, y: 0 },
    ]);
  });

  describe('a node walled in behind another node', () => {
    function seedGatedMap(walls: { x: number; y: number }[]): void {
      seedWorldNodes(
        [node('Gate', 'Carrina', 1, 1), node('Behind', 'Carrina', 2, 1)],
        [],
        { Carrina: { width: 3, height: 3, denseTiles: walls } },
      );
      standAt(carrina(0, 1));
    }

    it('has no normal route past the gate node', () => {
      seedGatedMap([carrina(1, 0), carrina(1, 2)]);

      expect(travelPathTo('Behind')).toBeUndefined();
    });

    it('crosses the gate node when passing through nodes is allowed', () => {
      seedGatedMap([carrina(1, 0), carrina(1, 2)]);
      travelPathTo('Behind');

      expect(travelPathThroughNodesTo('Behind')).toEqual([
        { kind: 'Move', mapName: 'Carrina', x: 1, y: 1 },
        { kind: 'Move', mapName: 'Carrina', x: 2, y: 1 },
      ]);
    });

    it('still walks around a node when a route around it exists', () => {
      seedGatedMap([carrina(1, 2)]);

      expect(travelPathThroughNodesTo('Behind')).not.toContainEqual({
        kind: 'Move',
        mapName: 'Carrina',
        x: 1,
        y: 1,
      });
    });
  });

  describe('a CollectibleGate node', () => {
    const requiredIds = ['ruby', 'lotus'] as CollectibleId[];

    function seedGateMap(foundIds: CollectibleId[] = []): void {
      seedWorldNodes(
        [
          node('Memory Gateway', 'Carrina', 1, 1, 'CollectibleGate'),
          node('Behind', 'Carrina', 2, 1),
        ],
        [],
        {
          Carrina: {
            width: 3,
            height: 3,
            denseTiles: [carrina(1, 0), carrina(1, 2)],
          },
        },
      );
      seedContent([
        ensureCollectibleGate({
          id: 'Memory Gateway' as CollectibleGateId,
          name: 'Memory Gateway',
          requiredCollectibleIds: requiredIds,
        }),
      ]);
      seedGamestate((state) => {
        state.world.currentLocation = carrina(0, 1);
        foundIds.forEach((id) => applyCollectibleGrant(state, id, 1));
      });
    }

    it('cannot be traveled to while shut', () => {
      seedGateMap(requiredIds.slice(0, 1));

      expect(travelPathTo('Memory Gateway')).toBeUndefined();
    });

    it('is never crossed while shut, even as a last resort', () => {
      seedGateMap(requiredIds.slice(0, 1));

      expect(travelRouteTo('Behind')).toBeUndefined();
    });

    it('can be traveled to once every collectible is found', () => {
      seedGateMap(requiredIds);

      expect(travelPathTo('Memory Gateway')).toEqual([
        { kind: 'Move', mapName: 'Carrina', x: 1, y: 1 },
      ]);
    });

    it('leads on to the node behind it from its own tile', () => {
      seedGateMap(requiredIds);

      expect(travelPathFrom(carrina(1, 1), 'Behind')).toEqual([
        { kind: 'Move', mapName: 'Carrina', x: 2, y: 1 },
      ]);
    });

    it('is open to content tooling that ignores collectible gates', () => {
      seedGateMap();

      expect(
        travelPathFrom(carrina(0, 1), 'Memory Gateway', true, true),
      ).toHaveLength(1);
    });
  });

  describe('through a TeleportNode pair', () => {
    beforeEach(() => {
      seedWorldNodes(
        [
          teleportOut('To Craggled Mire', 'Carrina', 2, 'from-carrina'),
          teleportIn('To Carrina', 'CraggledMire', 0, 'from-carrina'),
          node('Forest Ruins', 'CraggledMire', 2, 0),
        ],
        [],
        { Carrina: fiveByFive, CraggledMire: fiveByFive },
      );
      standAt(carrina(0, 0));
    });

    const crossing = [
      { kind: 'Move', mapName: 'Carrina', x: 1, y: 0 },
      { kind: 'Move', mapName: 'Carrina', x: 2, y: 0 },
      { kind: 'Teleport', mapName: 'CraggledMire', x: 0, y: 0 },
    ];
    const onToRuins = [
      ...crossing,
      { kind: 'Move', mapName: 'CraggledMire', x: 1, y: 0 },
      { kind: 'Move', mapName: 'CraggledMire', x: 2, y: 0 },
    ];

    it('composes a cross-map path', () => {
      expect(travelPathTo('Forest Ruins')).toEqual(onToRuins);
    });

    it.each([
      [
        'refuses to cross maps at all when allowTeleport is false, even through an unlocked pair',
        { destination: 'Forest Ruins' },
      ],
      [
        'refuses to travel directly to a TeleportNode at all when allowTeleport is false',
        { destination: 'To Craggled Mire' },
      ],
    ])('%s', (_title, { destination }) => {
      expect(travelPathTo(destination, false)).toBeUndefined();
    });

    it.each([
      [
        'does not route through a pair still locked behind a collectible gate',
        {
          locked: ['To Craggled Mire', 'To Carrina'],
          destination: 'Forest Ruins',
        },
      ],
      [
        'refuses to travel directly to a TeleportNode still locked behind a collectible gate',
        { locked: ['To Craggled Mire'], destination: 'To Craggled Mire' },
      ],
    ])('%s', (_title, { locked, destination }) => {
      lockBehindCollectible(...locked);

      expect(travelPathTo(destination)).toBeUndefined();
    });

    it('routes through a locked pair when ignoreCollectibleGate is set', () => {
      lockBehindCollectible('To Craggled Mire', 'To Carrina');

      expect(travelPathTo('Forest Ruins', true, true)).toEqual(onToRuins);
    });

    it('travels through a TeleportNode when it is the destination itself, not just a waypoint', () => {
      expect(travelPathTo('To Craggled Mire')).toEqual(crossing);
    });

    it('has no route to a TeleportNode on another map', () => {
      standAt({ mapName: 'CraggledMire', x: 4, y: 4 });

      expect(travelPathTo('To Craggled Mire')).toBeUndefined();
    });
  });

  it('routes around a node tile that is not the destination', () => {
    seedWorldNodes(
      [
        node('Some Other Node', 'Carrina', 1, 1),
        node('Field Ruins', 'Carrina', 2, 1),
      ],
      [],
      { Carrina: { width: 3, height: 3 } },
    );
    standAt(carrina(0, 1));

    const path = travelPathTo('Field Ruins');

    expect(path).not.toBeUndefined();
    expect(path?.some((step) => step.x === 1 && step.y === 1)).toBe(false);
  });

  it('detours onto a longer Path Tiles route instead of the shortest off-road one', () => {
    // Row 0 and column 4 are path; the shorter off-road diagonal costs more than the longer on-path route.
    const pathTiles = [0, 1, 2, 3, 4]
      .map((x) => carrina(x, 0))
      .concat([1, 2, 3, 4].map((y) => carrina(4, y)));
    seedWorldNodes([node('Field Ruins', 'Carrina', 4, 4)], pathTiles, {
      Carrina: fiveByFive,
    });
    standAt(carrina(0, 0));

    const path = travelPathTo('Field Ruins');

    expect(path).not.toBeUndefined();
    expect(path?.every((step) => step.x === 4 || step.y === 0)).toBe(true);
  });

  it('chains through two teleport hops when no single hop reaches the destination', () => {
    // Larsia only pairs with CraggledMire, not with the Kingdom's own map, so this needs two hops.
    seedWorldNodes(
      [
        teleportOut('To Mire', 'Carrina', 2, 'mire-from-carrina'),
        teleportIn('From Carrina', 'CraggledMire', 0, 'mire-from-carrina'),
        teleportOut('To Larsia', 'CraggledMire', 3, 'larsia-from-mire'),
        teleportIn('From Mire', 'Larsia', 0, 'larsia-from-mire'),
        node('Mescalin Expanse', 'Larsia', 2, 0),
      ],
      [],
      { Carrina: fiveByFive, CraggledMire: fiveByFive, Larsia: fiveByFive },
    );
    standAt(carrina(0, 0));

    expect(travelPathTo('Mescalin Expanse')).toEqual([
      { kind: 'Move', mapName: 'Carrina', x: 1, y: 0 },
      { kind: 'Move', mapName: 'Carrina', x: 2, y: 0 },
      { kind: 'Teleport', mapName: 'CraggledMire', x: 0, y: 0 },
      { kind: 'Move', mapName: 'CraggledMire', x: 1, y: 0 },
      { kind: 'Move', mapName: 'CraggledMire', x: 2, y: 0 },
      { kind: 'Move', mapName: 'CraggledMire', x: 3, y: 0 },
      { kind: 'Teleport', mapName: 'Larsia', x: 0, y: 0 },
      { kind: 'Move', mapName: 'Larsia', x: 1, y: 0 },
      { kind: 'Move', mapName: 'Larsia', x: 2, y: 0 },
    ]);
  });

  it('routes to each destination behind the same hops from one origin', () => {
    seedWorldNodes(
      [
        teleportOut('To Mire', 'Carrina', 2, 'mire-from-carrina'),
        teleportIn('From Carrina', 'CraggledMire', 0, 'mire-from-carrina'),
        node('Swampfields', 'CraggledMire', 2, 0),
        node('Miremetal Mines', 'CraggledMire', 0, 2),
      ],
      [],
      { Carrina: fiveByFive, CraggledMire: fiveByFive },
    );
    standAt(carrina(0, 0));

    expect(travelPathTo('Swampfields')?.slice(-2)).toEqual([
      { kind: 'Move', mapName: 'CraggledMire', x: 1, y: 0 },
      { kind: 'Move', mapName: 'CraggledMire', x: 2, y: 0 },
    ]);
    expect(travelPathTo('Miremetal Mines')?.slice(-2)).toEqual([
      { kind: 'Move', mapName: 'CraggledMire', x: 0, y: 1 },
      { kind: 'Move', mapName: 'CraggledMire', x: 0, y: 2 },
    ]);
  });

  it('gives each origin its own hop routes when lookups from two origins interleave', () => {
    seedWorldNodes(
      [
        teleportOut('To Mire', 'Carrina', 2, 'mire-from-carrina'),
        teleportIn('From Carrina', 'CraggledMire', 0, 'mire-from-carrina'),
        node('Swampfields', 'CraggledMire', 2, 0),
        node('Miremetal Mines', 'CraggledMire', 0, 2),
      ],
      [],
      { Carrina: fiveByFive, CraggledMire: fiveByFive },
    );

    expect(travelPathFrom(carrina(0, 0), 'Swampfields')?.[0]).toEqual(
      carrinaMove(1, 0),
    );
    expect(travelPathFrom(carrina(4, 0), 'Swampfields')?.[0]).toEqual(
      carrinaMove(3, 0),
    );
    expect(travelPathFrom(carrina(0, 0), 'Miremetal Mines')?.[0]).toEqual(
      carrinaMove(1, 0),
    );
    expect(travelPathFrom(carrina(4, 0), 'Miremetal Mines')?.[0]).toEqual(
      carrinaMove(3, 0),
    );
  });

  it('picks the cheaper of two competing teleport routes, not just the first one found', () => {
    // Seeded before the cheaper exit, so a "first match wins" router would pick it.
    seedWorldNodes(
      [
        teleportOut('Far Exit', 'Carrina', 4, 'to-cm'),
        teleportOut('Near Exit', 'Carrina', 1, 'to-cm'),
        teleportIn('CM Entrance', 'CraggledMire', 0, 'to-cm'),
        node('Some Place', 'CraggledMire', 0, 2),
      ],
      [],
      { Carrina: fiveByFive, CraggledMire: fiveByFive },
    );
    standAt(carrina(0, 0));

    expect(travelPathTo('Some Place')).toEqual([
      { kind: 'Move', mapName: 'Carrina', x: 1, y: 0 },
      { kind: 'Teleport', mapName: 'CraggledMire', x: 0, y: 0 },
      { kind: 'Move', mapName: 'CraggledMire', x: 0, y: 1 },
      { kind: 'Move', mapName: 'CraggledMire', x: 0, y: 2 },
    ]);
  });

  it('returns undefined when no teleport chain connects to the destination map at all', () => {
    seedWorldNodes(
      [
        teleportOut('To Mire', 'Carrina', 2, 'mire-from-carrina'),
        teleportIn('From Carrina', 'CraggledMire', 0, 'mire-from-carrina'),
        node('Mescalin Expanse', 'Larsia', 2, 0),
      ],
      [],
      { Carrina: fiveByFive, CraggledMire: fiveByFive, Larsia: fiveByFive },
    );
    standAt(carrina(0, 0));

    expect(travelPathTo('Mescalin Expanse')).toBeUndefined();
  });
});

describe('travelPathFrom', () => {
  beforeEach(() => {
    seedWorldNodes([node('Field Ruins', 'Carrina', 2, 0)], [], {
      Carrina: fiveByFive,
    });
  });

  // Worker travel relies on paths from a non-party origin.
  it('paths from an arbitrary origin, not just the current location', () => {
    standAt(carrina(4, 4));

    expect(travelPathFrom(carrina(0, 0), 'Field Ruins')).toEqual([
      { kind: 'Move', mapName: 'Carrina', x: 1, y: 0 },
      { kind: 'Move', mapName: 'Carrina', x: 2, y: 0 },
    ]);
  });

  it('still walks to a node on the same map when teleports are disallowed', () => {
    expect(travelPathFrom(carrina(1, 0), 'Field Ruins', false)).toEqual([
      carrinaMove(2, 0),
    ]);
  });

  it('returns undefined when the destination node does not exist', () => {
    expect(travelPathFrom(carrina(0, 0), 'Nowhere')).toBeUndefined();
  });

  it('caches by (origin, destination)', () => {
    const first = travelPathFrom(carrina(0, 0), 'Field Ruins');

    expect(travelPathFrom(carrina(0, 0), 'Field Ruins')).toBe(first);
  });

  it('invalidates the cache once the maps reload', () => {
    const first = travelPathFrom(carrina(0, 0), 'Field Ruins');

    seedWorldNodes([node('Field Ruins', 'Carrina', 2, 0)], [], {
      Carrina: fiveByFive,
    });
    const second = travelPathFrom(carrina(0, 0), 'Field Ruins');

    expect(second).not.toBe(first);
    expect(second).toEqual(first);
  });

  // A newly-found collectible can unlock a gated TeleportNode, so a cached route must not outlive it.
  it('invalidates the cache once a new collectible is discovered', () => {
    const first = travelPathFrom(carrina(0, 0), 'Field Ruins');

    seedGamestate((state) =>
      applyCollectibleGrant(state, 'relic' as CollectibleId, 1),
    );
    const second = travelPathFrom(carrina(0, 0), 'Field Ruins');

    expect(second).not.toBe(first);
    expect(second).toEqual(first);
  });
});

describe('travelPathFrom via teleport-level outposts', () => {
  const ready = OUTPOST_TELEPORT_LEVEL;
  const notReady = OUTPOST_TELEPORT_LEVEL - 1;

  const twentyByThree = { width: 20, height: 3 };
  const origin = carrina(0, 0);

  function seedOutposts(levels: Record<string, number>): void {
    seedGamestate((state) => {
      state.outposts = Object.fromEntries(
        Object.entries(levels).map(([name, level]) => [name, { level }]),
      );
      ['Carrina', 'CraggledMire'].forEach((mapName) =>
        ledgerMark(state.discoveredMaps, mapName),
      );
    });
  }

  beforeEach(() => {
    seedWorldNodes(
      [
        node('Carrina Outpost', 'Carrina', 1, 0, 'Outpost'),
        node('Mire Outpost', 'CraggledMire', 1, 0, 'Outpost'),
        node('Bog', 'CraggledMire', 2, 0),
      ],
      [],
      { Carrina: twentyByThree, CraggledMire: twentyByThree },
    );
  });

  it('hops between maps through two teleport-level outposts with no TeleportNode pair', () => {
    seedOutposts({ 'Carrina Outpost': ready, 'Mire Outpost': ready });

    expect(travelPathFrom(origin, 'Bog')).toEqual([
      { kind: 'Move', mapName: 'Carrina', x: 1, y: 0 },
      { kind: 'Teleport', mapName: 'CraggledMire', x: 1, y: 0 },
      { kind: 'Move', mapName: 'CraggledMire', x: 2, y: 0 },
    ]);
  });

  it('ignores an outpost below teleport level, and the cache picks it up once it levels', () => {
    seedOutposts({ 'Carrina Outpost': ready, 'Mire Outpost': notReady });

    expect(travelPathFrom(origin, 'Bog')).toBeUndefined();

    seedOutposts({ 'Carrina Outpost': ready, 'Mire Outpost': ready });
    expect(travelPathFrom(origin, 'Bog')).toHaveLength(3);
  });

  it('never hops when teleports are disallowed, for content-only tooling, or with outpost routing off', () => {
    seedOutposts({ 'Carrina Outpost': ready, 'Mire Outpost': ready });

    expect(travelPathFrom(origin, 'Bog', false)).toBeUndefined();
    expect(travelPathFrom(origin, 'Bog', true, true)).toBeUndefined();
    expect(
      travelPathFrom(
        origin,
        'Bog',
        true,
        false,
        'AvoidExceptHappenings',
        'None',
      ),
    ).toBeUndefined();
  });

  it('AllMaxed hops through every outpost regardless of save levels, even for content-only tooling', () => {
    seedOutposts({});

    expect(
      travelPathFrom(
        origin,
        'Bog',
        true,
        true,
        'AvoidExceptHappenings',
        'AllMaxed',
      ),
    ).toEqual([
      { kind: 'Move', mapName: 'Carrina', x: 1, y: 0 },
      { kind: 'Teleport', mapName: 'CraggledMire', x: 1, y: 0 },
      { kind: 'Move', mapName: 'CraggledMire', x: 2, y: 0 },
    ]);
    expect(travelPathFrom(origin, 'Bog', true, true)).toBeUndefined();
  });

  it('AllMaxed skips collectible-gated outposts unless gates are ignored', () => {
    seedOutposts({});
    lockBehindCollectible('Mire Outpost');

    expect(
      travelPathFrom(
        origin,
        'Bog',
        true,
        false,
        'AvoidExceptHappenings',
        'AllMaxed',
      ),
    ).toBeUndefined();
    expect(
      travelPathFrom(
        origin,
        'Bog',
        true,
        true,
        'AvoidExceptHappenings',
        'AllMaxed',
      ),
    ).toHaveLength(3);
  });

  it('takes an outpost hop within one map when it beats walking', () => {
    seedWorldNodes(
      [
        node('Carrina Outpost', 'Carrina', 1, 0, 'Outpost'),
        node('Far Outpost', 'Carrina', 18, 0, 'Outpost'),
        node('Cliff', 'Carrina', 19, 0),
      ],
      [],
      { Carrina: twentyByThree },
    );
    seedOutposts({ 'Carrina Outpost': ready, 'Far Outpost': ready });

    expect(travelPathFrom(origin, 'Cliff')).toEqual([
      { kind: 'Move', mapName: 'Carrina', x: 1, y: 0 },
      { kind: 'Teleport', mapName: 'Carrina', x: 18, y: 0 },
      { kind: 'Move', mapName: 'Carrina', x: 19, y: 0 },
    ]);
  });
});
