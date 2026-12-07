import { ensureCollectibleGate } from '@helpers/content/ensure-collectiblegate';
import { applyCollectibleGrant } from '@helpers/item/collectibles';
import {
  isWorldNodeGateOpen,
  worldNodeGateProgress,
} from '@helpers/world-node/world-node-gate';
import type { CollectibleGateId, CollectibleId } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const requiredIds = ['ruby', 'lotus', 'orb'] as CollectibleId[];

function seedGate() {
  seedContent([
    ensureCollectibleGate({
      id: 'gate' as CollectibleGateId,
      name: 'Memory Gateway',
      requiredCollectibleIds: requiredIds,
    }),
  ]);
  return seedWorldNodes([
    { name: 'Memory Gateway', type: 'CollectibleGate' },
    { name: 'Field Ruins', type: 'ExploreNode' },
  ]);
}

function grant(ids: CollectibleId[]) {
  return seedGamestate((state) =>
    ids.forEach((id) => applyCollectibleGrant(state, id, 1)),
  );
}

describe('worldNodeGateProgress', () => {
  it('counts found collectibles against the requirement', () => {
    const nodes = seedGate();
    grant(['ruby', 'unrelated'] as CollectibleId[]);

    expect(worldNodeGateProgress(nodes['Memory Gateway'])).toEqual({
      obtained: 1,
      total: 3,
    });
  });
});

describe('isWorldNodeGateOpen', () => {
  it.each([
    [
      'is shut until every required collectible is found',
      {
        found: requiredIds.slice(0, 2),
        open: false,
      },
    ],
    [
      'opens once every required collectible is found',
      {
        found: requiredIds,
        open: true,
      },
    ],
  ])('%s', (_title, { found, open }) => {
    const nodes = seedGate();
    grant(found);

    expect(isWorldNodeGateOpen(nodes['Memory Gateway'])).toBe(open);
  });

  it('never blocks a node that is not a gate', () => {
    const nodes = seedGate();

    expect(isWorldNodeGateOpen(nodes['Field Ruins'])).toBe(true);
  });

  it('stays shut when a gate node has no content', () => {
    const nodes = seedWorldNodes([
      { name: 'Unknown Gate', type: 'CollectibleGate' },
    ]);

    expect(isWorldNodeGateOpen(nodes['Unknown Gate'])).toBe(false);
  });
});
