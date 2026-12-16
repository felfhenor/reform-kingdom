import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureExchangeNode } from '@helpers/content/ensure-exchangenode';
import { ensureOutpost } from '@helpers/content/ensure-outpost';
import { ensureRegion } from '@helpers/content/ensure-region';
import { applyCollectibleGrant } from '@helpers/item/collectibles';
import {
  isWorldNodeCollectibleGateMet,
  isWorldNodeForgotten,
  isWorldNodeHidden,
  isWorldNodeMapVisited,
  isWorldNodeNameRemoved,
  isWorldNodeVisible,
  worldNodeDisplayName,
  worldNodeDisplayNameWithRegion,
  worldNodeLocationHint,
  worldNodeMapsBuild,
  worldNodeTown,
} from '@helpers/world-node/world-nodes';
import type {
  CollectibleId,
  EdictId,
  EncounterContent,
  EncounterId,
  ExchangeNodeId,
  GameMap,
  OutpostId,
  TiledLayer,
  TiledMap,
  TiledObject,
  WorldNodeEntry,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

function found({
  node = false,
  collectibles = [],
}: { node?: boolean; collectibles?: string[] } = {}): void {
  seedGamestate((state) => {
    if (node) state.worldDiscoveries['Forest Ruins'] = { foundAt: 1 };
    collectibles.forEach((id) =>
      applyCollectibleGrant(state, id as CollectibleId, 1),
    );
  });
}

function buildObject(overrides: Partial<TiledObject>): TiledObject {
  return {
    id: 1,
    name: 'Unnamed',
    type: '',
    x: 0,
    y: 0,
    width: 64,
    height: 64,
    visible: true,
    ...overrides,
  };
}

function buildMap(objects: { exploreNodes?: TiledObject[] }): TiledMap {
  const layers: TiledLayer[] = [
    {
      id: 1,
      name: 'Explore Nodes',
      type: 'objectgroup',
      visible: true,
      objects: objects.exploreNodes ?? [],
    },
  ];

  return {
    width: 50,
    height: 50,
    tilewidth: 64,
    tileheight: 64,
    tilesets: [],
    layers,
  };
}

describe('worldNodeMapsBuild', () => {
  it('converts pixel object coordinates to tile coordinates', () => {
    const kingdom = buildObject({
      name: 'Duchy of Carrina',
      type: 'Kingdom',
      x: 1536,
      y: 1600,
    });

    const maps = new Map<string, GameMap>([
      [
        'Carrina',
        { name: 'Carrina', data: buildMap({ exploreNodes: [kingdom] }) },
      ],
    ]);

    const { byPosition, byName } = worldNodeMapsBuild(maps);

    expect(byPosition['Carrina'][24][24]).toEqual({
      mapName: 'Carrina',
      x: 24,
      y: 24,
      nodeName: 'Duchy of Carrina',
      nodeData: kingdom,
    });
    expect(byName['Duchy of Carrina']).toEqual({
      mapName: 'Carrina',
      x: 24,
      y: 24,
      nodeName: 'Duchy of Carrina',
      nodeData: kingdom,
    });
  });
});

function buildEntry(): WorldNodeEntry {
  return seedWorldNodes([{ name: 'Forest Ruins', type: 'ExploreNode' }])[
    'Forest Ruins'
  ];
}

function buildEncounter(
  overrides: Partial<EncounterContent> = {},
): EncounterContent {
  return ensureEncounter({
    id: 'encounter-forest-ruins' as EncounterId,
    name: 'Forest Ruins',
    levelRange: { min: 1, max: 3 },
    ...overrides,
  });
}

describe('encounter-backed node accessors', () => {
  describe('isWorldNodeHidden', () => {
    it('is true when the matching encounter is marked hidden', () => {
      seedContent([buildEncounter({ hidden: true })]);

      expect(isWorldNodeHidden(buildEntry())).toBe(true);
    });
  });

  describe('isWorldNodeVisible', () => {
    it.each<
      [string, { encounter: Partial<EncounterContent>; visible: boolean }]
    >([
      [
        'is true for a non-hidden node',
        {
          encounter: { hidden: false },
          visible: true,
        },
      ],
      [
        'is false for a hidden node that has not been discovered',
        {
          encounter: { hidden: true },
          visible: false,
        },
      ],
      [
        'is false for a collectible-gated node whose gate is unmet, even though it is not hidden',
        {
          encounter: {
            hidden: false,
            invisibleUntilCollectibleIdsFound: ['Gobweb' as CollectibleId],
          },
          visible: false,
        },
      ],
    ])('%s', (_title, { encounter, visible }) => {
      seedContent([buildEncounter(encounter)]);

      expect(isWorldNodeVisible(buildEntry())).toBe(visible);
    });

    it('is true for a hidden node that has been discovered', () => {
      seedContent([buildEncounter({ hidden: true })]);
      found({ node: true });

      expect(isWorldNodeVisible(buildEntry())).toBe(true);
    });
  });

  describe('isWorldNodeCollectibleGateMet', () => {
    it('is false for every node of a removed type, and only that type', () => {
      seedContent([
        ensureOutpost({ id: 'outpost' as OutpostId, name: 'Old Camp' }),
        buildEncounter(),
      ]);
      const nodes = seedWorldNodes([
        { name: 'Old Camp', type: 'Outpost' },
        { name: 'Forest Ruins', type: 'ExploreNode' },
      ]);

      expect(isWorldNodeCollectibleGateMet(nodes['Old Camp'])).toBe(true);

      seedGamestate((state) => {
        state.globalEffectSums.removedWorldNodeTypes.Outpost = true;
      });
      expect(isWorldNodeCollectibleGateMet(nodes['Old Camp'])).toBe(false);
      expect(isWorldNodeCollectibleGateMet(nodes['Forest Ruins'])).toBe(true);
    });

    it.each([
      [
        'is false when any required collectible has not been found',
        {
          required: ['Gobweb', 'Venom Orb'],
          collectibles: ['Gobweb'],
          met: false,
        },
      ],
      [
        'is true once every required collectible has been found',
        {
          required: ['Gobweb'],
          collectibles: ['Gobweb', 'ruby'],
          met: true,
        },
      ],
    ])('%s', (_title, { required, collectibles, met }) => {
      seedContent([
        buildEncounter({
          invisibleUntilCollectibleIdsFound: required as CollectibleId[],
        }),
      ]);
      found({ collectibles });

      expect(isWorldNodeCollectibleGateMet(buildEntry())).toBe(met);
    });

    it.each([
      [
        'keeps a one-time encounter open until its collectibles are found',
        { collectibles: ['Memory'], open: true },
      ],
      [
        'closes a one-time encounter but keeps its name and rewards once they are found',
        { collectibles: ['Memory', 'Relic'], open: false },
      ],
    ])('%s', (_title, { collectibles, open }) => {
      seedContent([
        buildEncounter({
          unfightableOnceCollectibleIdsFound: [
            'Memory',
            'Relic',
          ] as CollectibleId[],
        }),
      ]);
      found({ collectibles });
      const entry = buildEntry();

      expect(isWorldNodeCollectibleGateMet(entry)).toBe(open);
      expect(isWorldNodeForgotten(entry)).toBe(!open);
      expect(isWorldNodeNameRemoved('Forest Ruins')).toBe(false);
      expect(worldNodeDisplayName('Forest Ruins')).toBe('Forest Ruins');
    });

    it('hides an edict reward exchange until the run has cleared one of its edicts', () => {
      seedContent([
        ensureExchangeNode({
          id: 'pond' as ExchangeNodeId,
          name: 'Pond of Memories',
          exchanges: [
            {
              kind: 'Collectible',
              requiredEdictId: 'iron-blood' as EdictId,
              output: { collectibleId: 'vow' as CollectibleId },
              costs: [],
            },
          ],
        }),
      ]);
      const nodes = seedWorldNodes([
        { name: 'Pond of Memories', type: 'ExchangeNode' },
      ]);
      const pond = nodes['Pond of Memories'];

      expect(isWorldNodeCollectibleGateMet(pond)).toBe(false);

      seedGamestate((state) => {
        state.legacyClearedEdicts = ['other' as EdictId];
      });
      expect(isWorldNodeCollectibleGateMet(pond)).toBe(false);

      seedGamestate((state) => {
        state.legacyClearedEdicts = ['iron-blood' as EdictId];
      });
      expect(isWorldNodeCollectibleGateMet(pond)).toBe(true);
    });

    it('shows an exchange selling a collectible with no edict', () => {
      seedContent([
        ensureExchangeNode({
          id: 'cartographer' as ExchangeNodeId,
          name: 'Cartographer',
          exchanges: [
            {
              kind: 'Collectible',
              output: { collectibleId: 'map' as CollectibleId },
              costs: [],
            },
          ],
        }),
      ]);
      const nodes = seedWorldNodes([
        { name: 'Cartographer', type: 'ExchangeNode' },
      ]);

      expect(isWorldNodeCollectibleGateMet(nodes['Cartographer'])).toBe(true);
    });
  });

  describe('worldNodeTown', () => {
    it('returns undefined for a same-name node backed by a different content type', () => {
      seedContent([buildEncounter()]);

      expect(worldNodeTown(buildEntry())).toBeUndefined();
    });
  });
});

describe('worldNodeDisplayName', () => {
  it('masks a hidden, undiscovered node as "???"', () => {
    seedContent([buildEncounter({ hidden: true })]);
    seedWorldNodes([{ name: 'Forest Ruins', type: 'ExploreNode' }]);

    expect(worldNodeDisplayName('Forest Ruins')).toBe('???');
  });

  it('falls back to the raw name when the node no longer resolves', () => {
    expect(worldNodeDisplayName('Ghost Node')).toBe('Ghost Node');
  });
});

describe('worldNodeLocationHint', () => {
  function seedHidden(): void {
    seedContent([
      buildEncounter({ hidden: true }),
      ensureRegion({ name: 'Carrina', mapName: 'TestMap' }),
    ]);
    seedWorldNodes([{ name: 'Forest Ruins', type: 'ExploreNode' }]);
  }

  it('names the region of a hidden node on a visited map', () => {
    seedHidden();
    seedGamestate((state) => {
      state.discoveredMaps['TestMap'] = { foundAt: 1 };
    });

    expect(worldNodeLocationHint('Forest Ruins')).toBe('Somewhere in Carrina');
  });

  it('only says unvisited region before the map is visited', () => {
    seedHidden();
    seedGamestate();

    expect(worldNodeLocationHint('Forest Ruins')).toBe('Unvisited Region');
  });
});

describe('worldNodeDisplayNameWithRegion', () => {
  function seedNode(hidden: boolean): void {
    seedContent([
      buildEncounter({ hidden }),
      ensureRegion({ name: 'Carrina', mapName: 'TestMap' }),
    ]);
    seedWorldNodes([{ name: 'Forest Ruins', type: 'ExploreNode' }]);
  }

  it('names the region once its map is visited', () => {
    seedNode(false);
    seedGamestate((state) => {
      state.discoveredMaps['TestMap'] = { foundAt: 1 };
    });

    expect(worldNodeDisplayNameWithRegion('Forest Ruins')).toBe(
      'Forest Ruins (Carrina)',
    );
  });

  it('masks the region before the map is visited', () => {
    seedNode(false);
    seedGamestate();

    expect(worldNodeDisplayNameWithRegion('Forest Ruins')).toBe(
      'Forest Ruins (Unvisited Region)',
    );
  });
});

describe('isWorldNodeMapVisited', () => {
  it('treats an unplaced name as visited', () => {
    expect(isWorldNodeMapVisited('Ghost Node')).toBe(true);
  });
});
