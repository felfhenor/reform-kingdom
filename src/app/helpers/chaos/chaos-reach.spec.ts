import {
  chaosIsNodeOpen,
  chaosReachableNodes,
} from '@helpers/chaos/chaos-reach';
import { ensureCollectibleGate } from '@helpers/content/ensure-collectiblegate';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureExchangeNode } from '@helpers/content/ensure-exchangenode';
import { ensureCollectible } from '@helpers/content/ensure-item';
import { isWorldNodeGateOpen } from '@helpers/world-node/world-node-gate';
import {
  isWorldNodeCollectibleGateMet,
  worldNodeLookup,
} from '@helpers/world-node/world-nodes';
import type {
  CollectibleGateId,
  CollectibleId,
  EdictId,
  EncounterId,
  ExchangeNodeId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const ruby = 'ruby' as CollectibleId;

function teleport(tag: string, toTag: string) {
  return [
    { name: 'tag', type: 'string', value: tag },
    { name: 'toTag', type: 'string', value: toTag },
  ];
}

beforeEach(() => {
  seedContent([
    ensureCollectible({ id: ruby, name: ruby }),
    ensureCollectibleGate({
      id: 'Barrier' as CollectibleGateId,
      name: 'Barrier',
      requiredCollectibleIds: [ruby],
    }),
    ensureExchangeNode({
      id: 'Vault' as ExchangeNodeId,
      name: 'Vault',
      exchanges: [
        {
          kind: 'Collectible',
          output: { collectibleId: ruby },
          requiredEdictId: 'vow' as EdictId,
          costs: [],
        },
      ],
    }),
    ...['Field', 'Camp', 'Hut', 'Beyond', 'Cove'].map((name) =>
      ensureEncounter({ id: name as EncounterId, name }),
    ),
    ensureEncounter({
      id: 'Tower' as EncounterId,
      name: 'Tower',
      invisibleUntilCollectibleIdsFound: [ruby],
    }),
  ]);
  seedWorldNodes(
    [
      { name: 'Kingdom', type: 'Kingdom', x: 0 },
      { name: 'Field', type: 'ExploreNode', x: 2 },
      { name: 'Tower', type: 'ExploreNode', x: 3 },
      { name: 'Beyond', type: 'ExploreNode', x: 4 },
      {
        name: 'Portal',
        type: 'TeleportNode',
        x: 1,
        properties: teleport('a', 'b'),
      },
      { name: 'Hut', type: 'ExploreNode', x: 6 },
      {
        name: 'Arrival',
        type: 'TeleportNode',
        mapName: 'Isle',
        x: 0,
        properties: teleport('b', 'a'),
      },
      { name: 'Camp', type: 'ExploreNode', mapName: 'Isle', x: 1 },
      { name: 'Vault', type: 'ExchangeNode', mapName: 'Isle', x: 2 },
      { name: 'Cove', type: 'ExploreNode', mapName: 'Isle', x: 3 },
      { name: 'Barrier', type: 'CollectibleGate', mapName: 'Pass', x: 0 },
    ],
    [],
    {
      TestMap: { width: 7, height: 1, denseTiles: [{ x: 5, y: 0 }] },
      Isle: { width: 4, height: 1 },
    },
  );
});

describe('chaosReachableNodes', () => {
  it.each([
    ['walks the corridor up to a gate', 'Field', [], true],
    ['stops at a gate whose collectible is missing', 'Tower', [], false],
    ['never passes a closed gate', 'Beyond', [], false],
    ['passes the gate once its collectible is held', 'Beyond', [ruby], true],
    ['crosses a teleport to the ground around its arrival', 'Camp', [], true],
    ['never crosses a wall tile', 'Hut', [ruby], false],
    [
      'never passes an exchange still locked by its edict',
      'Cove',
      [ruby],
      false,
    ],
  ])('%s', (_title, nodeName, owned, expected) => {
    expect(chaosReachableNodes(new Set(owned)).has(nodeName)).toBe(expected);
  });
});

describe('chaosIsNodeOpen', () => {
  it.each([
    ['agrees with the game gate checks holding nothing', []],
    ['agrees with the game gate checks holding ruby', [ruby]],
  ])('%s', (_title, owned: CollectibleId[]) => {
    seedGamestate((state) => {
      owned.forEach(
        (id) => (state.collectibles[id] = { quantity: 1, foundAt: 1 }),
      );
    });

    Object.values(worldNodeLookup().byName).forEach((entry) => {
      expect(chaosIsNodeOpen(entry, new Set(owned)), entry.nodeName).toBe(
        isWorldNodeCollectibleGateMet(entry) && isWorldNodeGateOpen(entry),
      );
    });
  });
});
