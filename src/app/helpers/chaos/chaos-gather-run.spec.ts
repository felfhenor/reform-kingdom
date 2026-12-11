import { chaosGatherNodeName } from '@helpers/chaos/chaos-gather-run';
import {
  ensureGathering,
  ensureGatherResult,
} from '@helpers/content/ensure-gathernode';
import { gatheringResultsAtLevel } from '@helpers/world-node/world-node-gathering';
import type { ChaosGatherTable, GatheringId, ItemId } from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const [woods, fields, bog] = ['Woods', 'Fields', 'Bog'] as GatheringId[];
function result(itemId: string, levelRequirement: number) {
  return ensureGatherResult({
    items: [{ itemId: itemId as ItemId, quantity: 1 }],
    levelRequirement,
  });
}
const gatherings = [
  ensureGathering({
    id: woods,
    name: woods,
    gatherResults: [result('stick', 0), result('wood', 1)],
  }),
  ensureGathering({
    id: fields,
    name: fields,
    gatherResults: [result('flax', 0), result('stick', 1)],
  }),
  ensureGathering({ id: bog, name: bog, gatherResults: [result('stick', 0)] }),
];
// Woods and Fields trade their tier 0 rows.
const swapped: ChaosGatherTable = {
  [woods]: [
    { gatheringId: fields, index: 0 },
    { gatheringId: woods, index: 1 },
  ],
  [fields]: [
    { gatheringId: woods, index: 0 },
    { gatheringId: fields, index: 1 },
  ],
};

// Woods keeps stick, but only at tier 1, while Fields gives it at tier 0.
const later: ChaosGatherTable = {
  [woods]: [
    { gatheringId: fields, index: 0 },
    { gatheringId: fields, index: 1 },
  ],
  [fields]: [
    { gatheringId: woods, index: 0 },
    { gatheringId: woods, index: 1 },
  ],
};

function seedTable(table: ChaosGatherTable): void {
  seedGamestate((state) => {
    state.chaos.gathering = table;
  });
}

beforeEach(() => {
  seedContent(gatherings);
  seedWorldNodes([
    { name: woods, type: 'GatherNode', mapName: 'Vale' },
    { name: fields, type: 'GatherNode', mapName: 'Vale' },
    { name: bog, type: 'GatherNode', mapName: 'Mire' },
  ]);
});

describe('gatheringResultsAtLevel', () => {
  it('yields the rows this run dealt to the node', () => {
    seedTable(swapped);

    expect(gatheringResultsAtLevel(gatherings[0], 0)[0].items[0].itemId).toBe(
      'flax',
    );
  });
});

describe('chaosGatherNodeName', () => {
  it.each([
    ['keeps the node when gathering is unshuffled', {}, woods, 'stick', woods],
    [
      'follows the material to the node that gives it at the lowest tier',
      swapped,
      woods,
      'stick',
      fields,
    ],
    [
      'prefers an earlier tier on another node over a later one on its own',
      later,
      woods,
      'stick',
      fields,
    ],
    [
      'keeps the node when it still gives the material as early as any other',
      swapped,
      fields,
      'flax',
      woods,
    ],
    [
      'stays on the map, never picking another map that gives it sooner',
      swapped,
      fields,
      'wood',
      woods,
    ],
  ])('%s', (_title, table, nodeName, itemId, expected) => {
    seedTable(table);

    expect(chaosGatherNodeName(nodeName, itemId as ItemId)).toBe(expected);
  });
});
