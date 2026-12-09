import { ledgerMark } from '@felfhenor/core';
import { worldNodeViewableArrival } from '@helpers/world-node/world-node-view';
import { describe, expect, it } from 'vitest';

import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

function seedExit(visitedMaps: string[]) {
  const nodes = seedWorldNodes([
    {
      name: 'To Mire',
      type: 'TeleportNode',
      properties: [{ name: 'toTag', type: 'string', value: 'Mire' }],
    },
    {
      name: 'From Carrina',
      type: 'TeleportNode',
      mapName: 'CraggledMire',
      properties: [{ name: 'tag', type: 'string', value: 'Mire' }],
    },
    { name: 'Camp', type: 'Outpost' },
  ]);
  seedGamestate((state) =>
    visitedMaps.forEach((map) => ledgerMark(state.discoveredMaps, map)),
  );
  return nodes;
}

describe('worldNodeViewableArrival', () => {
  it('returns the arrival once its map is visited', () => {
    const nodes = seedExit(['CraggledMire']);

    expect(worldNodeViewableArrival(nodes['To Mire'])?.nodeName).toBe(
      'From Carrina',
    );
  });

  it('hides an exit to a map the party has not been to', () => {
    const nodes = seedExit([]);

    expect(worldNodeViewableArrival(nodes['To Mire'])).toBeUndefined();
  });

  it('ignores nodes that are not map exits', () => {
    const nodes = seedExit(['TestMap']);

    expect(worldNodeViewableArrival(nodes['Camp'])).toBeUndefined();
  });
});
