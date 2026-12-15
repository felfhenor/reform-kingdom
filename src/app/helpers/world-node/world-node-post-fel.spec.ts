import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureCollectible } from '@helpers/content/ensure-item';
import { isWorldNodeNameRevealed } from '@helpers/world-node/world-node-post-fel';
import type { CollectibleId, EncounterId } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const fel = ensureCollectible({
  id: 'fel' as CollectibleId,
  name: 'Memory of the Forgetter',
});
const map = ensureCollectible({
  id: 'map' as CollectibleId,
  name: 'Map',
  postFel: true,
});
const plain = ensureCollectible({ id: 'plain' as CollectibleId, name: 'Key' });

describe('isWorldNodeNameRevealed', () => {
  it.each<[string, { gate: CollectibleId; found: CollectibleId[] }]>([
    [
      'hides a post-Fel node after Fel until its own gate is found',
      { gate: map.id, found: [fel.id] },
    ],
    [
      'hides a post-Fel node with its gate found before Fel falls',
      { gate: map.id, found: [map.id] },
    ],
  ])('%s', (_title, { gate, found }) => {
    seed(gate, found);

    expect(isWorldNodeNameRevealed('Ruins')).toBe(false);
  });

  it.each<[string, { gate: CollectibleId; found: CollectibleId[] }]>([
    [
      'reveals a post-Fel node once Fel and its gate are found',
      { gate: map.id, found: [fel.id, map.id] },
    ],
    ['ignores an ordinary gate', { gate: plain.id, found: [] }],
  ])('%s', (_title, { gate, found }) => {
    seed(gate, found);

    expect(isWorldNodeNameRevealed('Ruins')).toBe(true);
  });
});

function seed(gate: CollectibleId, found: CollectibleId[]): void {
  seedContent([
    fel,
    map,
    plain,
    ensureEncounter({
      id: 'ruins' as EncounterId,
      name: 'Ruins',
      invisibleUntilCollectibleIdsFound: [gate],
    }),
  ]);
  seedWorldNodes([{ name: 'Ruins', type: 'ExploreNode' }]);
  seedGamestate((state) => {
    found.forEach((id) => {
      state.collectibles[id] = { quantity: 1, foundAt: 1 };
    });
  });
}
