import {
  ensureGathering,
  ensureGatherResult,
} from '@helpers/content/ensure-gathernode';
import {
  discoveredGatherNodesFor,
  worldNodeGatherMaterialIds,
  worldNodeGatherMaterialTradeskillIds,
} from '@helpers/world-node/world-node-gathering-discovery';
import type {
  GatheringId,
  GatherResult,
  ItemId,
  TradeskillId,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';
import { describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

function result(itemId: string, overrides: Partial<GatherResult> = {}) {
  return ensureGatherResult({
    chance: 50,
    items: [{ itemId: itemId as ItemId, quantity: 1 }],
    ...overrides,
  });
}

function seedWoods(gatherResults: GatherResult[], nodeLevel = 0) {
  seedContent([
    ensureGathering({
      id: 'gather-1' as GatheringId,
      name: 'Wergen Woods',
      gatherResults,
    }),
  ]);
  seedGamestate(
    (state) => (state.gatherNodeLevels['Wergen Woods'] = { level: nodeLevel }),
  );
  return seedWorldNodes([
    { name: 'Wergen Woods', type: 'GatherNode' },
    { name: 'Signpost', type: 'ExploreNode' },
  ]);
}

function materialsAt(nodes: ReturnType<typeof seedWoods>, name: string) {
  return sortBy(worldNodeGatherMaterialIds(nodes[name]));
}

describe('worldNodeGatherMaterialIds', () => {
  it('lists each item the node yields once', () => {
    const nodes = seedWoods([
      result('wood'),
      result('sap'),
      result('wood', { items: [{ itemId: 'wood' as ItemId, quantity: 2 }] }),
    ]);

    expect(materialsAt(nodes, 'Wergen Woods')).toEqual(['sap', 'wood']);
  });

  it('includes a level-gated result only once the node reaches that level', () => {
    const results = [
      result('wood'),
      result('azurite', { levelRequirement: 2 }),
    ];

    expect(materialsAt(seedWoods(results), 'Wergen Woods')).toEqual(['wood']);
    expect(materialsAt(seedWoods(results, 2), 'Wergen Woods')).toEqual([
      'azurite',
      'wood',
    ]);
  });

  it('is empty for a node that isnt a gather node', () => {
    const nodes = seedWoods([result('wood')]);

    expect(materialsAt(nodes, 'Signpost')).toEqual([]);
  });
});

describe('worldNodeGatherMaterialTradeskillIds', () => {
  const tradeskillsFor = (
    nodes: ReturnType<typeof seedWoods>,
    itemId: string,
  ) =>
    sortBy(
      worldNodeGatherMaterialTradeskillIds(
        nodes['Wergen Woods'],
        itemId as ItemId,
      ),
    );

  it('merges the tradeskills of every result that yields the item, once each', () => {
    const nodes = seedWoods([
      result('wood', { tradeskillIds: ['woodworking' as TradeskillId] }),
      result('wood', {
        tradeskillIds: [
          'woodworking' as TradeskillId,
          'artificing' as TradeskillId,
        ],
      }),
      result('sap', { tradeskillIds: ['tailoring' as TradeskillId] }),
    ]);

    expect(tradeskillsFor(nodes, 'wood')).toEqual([
      'artificing',
      'woodworking',
    ]);
    expect(tradeskillsFor(nodes, 'sap')).toEqual(['tailoring']);
  });

  it('ignores results the node is not yet levelled for', () => {
    const nodes = seedWoods([
      result('wood', { tradeskillIds: ['woodworking' as TradeskillId] }),
      result('wood', {
        levelRequirement: 2,
        tradeskillIds: ['artificing' as TradeskillId],
      }),
    ]);

    expect(tradeskillsFor(nodes, 'wood')).toEqual(['woodworking']);
  });
});

describe('discoveredGatherNodesFor', () => {
  it('lists only discovered gather nodes yielding the item', () => {
    const nodes = seedWoods([result('wood')]);
    expect(discoveredGatherNodesFor('wood' as ItemId)).toEqual([]);

    seedGamestate((state) => {
      state.gatherNodeLevels['Wergen Woods'] = { level: 0 };
      state.visitedWorldNodes['Wergen Woods'] = { foundAt: 1 };
    });
    expect(discoveredGatherNodesFor('wood' as ItemId)).toEqual([
      nodes['Wergen Woods'],
    ]);
    expect(discoveredGatherNodesFor('sap' as ItemId)).toEqual([]);
  });

  it('skips a hidden node the player hasnt revealed', () => {
    seedWoods([]);
    seedContent([
      ensureGathering({
        id: 'gather-1' as GatheringId,
        name: 'Wergen Woods',
        hidden: true,
        gatherResults: [result('wood')],
      }),
    ]);
    seedGamestate((state) => {
      state.visitedWorldNodes['Wergen Woods'] = { foundAt: 1 };
    });

    expect(discoveredGatherNodesFor('wood' as ItemId)).toEqual([]);
  });
});
