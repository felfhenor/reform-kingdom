import { ledgerMark } from '@felfhenor/core';
import {
  ensureExchangeNode,
  ensureExchangeNodeExchange,
} from '@helpers/content/ensure-exchangenode';
import { ensureGathering } from '@helpers/content/ensure-gathernode';
import { ensureWorldNodeDevelopmentLevel } from '@helpers/content/ensure-helpers-core';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import {
  ensureCollectible,
  ensureEquipment,
  ensureItem,
} from '@helpers/content/ensure-item';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { ensureOutpost } from '@helpers/content/ensure-outpost';
import {
  ensureShrine,
  ensureShrineLevel,
} from '@helpers/content/ensure-shrine';
import { ensureTask } from '@helpers/content/ensure-task';
import { ensureTown } from '@helpers/content/ensure-town';
import { ensureWorker } from '@helpers/content/ensure-worker';
import {
  remembranceBestiary,
  remembranceCategories,
  remembranceCollectibles,
  remembranceDevelopment,
  remembranceEquipment,
  remembranceMaterials,
  remembranceTasks,
  remembranceWorkers,
} from '@helpers/remembrance/remembrance';
import type {
  CollectibleId,
  EdictId,
  EquipmentId,
  ExchangeNodeId,
  GatheringId,
  ItemId,
  MonsterId,
  OutpostId,
  ShrineId,
  TaskId,
  TownId,
  WorkerId,
  WorldNodeType,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const relicId = 'relic' as CollectibleId;
const swordId = 'sword' as EquipmentId;
const oreId = 'ore' as ItemId;
const debugItemId = 'debug' as ItemId;
const goblinId = 'goblin' as MonsterId;
const rescuedId = 'rescued' as WorkerId;
const townWorkerId = 'town-worker' as WorkerId;
const taskId = 'task' as TaskId;
const crownId = 'crown' as EquipmentId;
const essenceId = 'essence' as ItemId;
const developmentLevel = ensureWorldNodeDevelopmentLevel({});

beforeEach(() => {
  seedContent([
    ensureCollectible({ id: relicId, name: 'Relic' }),
    ensureCollectible({ id: 'lost' as CollectibleId, name: 'Lost' }),
    ensureEquipment({ id: swordId, name: 'Sword' }),
    ensureItem({ id: oreId, name: 'Ore' }),
    ensureItem({ id: debugItemId, name: 'Debug', unobtainable: true }),
    ensureMonster({ id: goblinId, name: 'Goblin' }),
    ensureWorker({ id: rescuedId, name: 'Rescued' }),
    ensureWorker({ id: townWorkerId, name: 'Town Worker' }),
    ensureTown({
      id: 'town' as TownId,
      name: 'Town',
      gathering: { workers: [{ workerId: townWorkerId }] },
    }),
    ensureShrine({
      id: 'shrine-a' as ShrineId,
      name: 'Shrine A',
      levels: [ensureShrineLevel(), ensureShrineLevel(), ensureShrineLevel()],
    }),
    ensureShrine({
      id: 'shrine-b' as ShrineId,
      name: 'Shrine B',
      levels: [ensureShrineLevel(), ensureShrineLevel()],
    }),
    ensureOutpost({
      id: 'outpost' as OutpostId,
      name: 'Outpost',
      levels: [developmentLevel, developmentLevel],
    }),
    ensureGathering({
      id: 'grove' as GatheringId,
      name: 'Grove',
      levels: [developmentLevel],
    }),
    ensureTask({ id: taskId, name: 'Task' }),
    ensureTask({ id: 'open' as TaskId, name: 'Open Task' }),
  ]);
});

describe('remembrance discovery categories', () => {
  it('counts each found entry once', () => {
    seedGamestate((state) => {
      state.collectibles[relicId] = { quantity: 3, foundAt: 1 };
      ledgerMark(state.discoveredEquipment, swordId);
    });

    expect(remembranceCollectibles()).toMatchObject({ current: 1, max: 2 });
    expect(remembranceEquipment()).toMatchObject({ current: 1, max: 1 });
  });

  it('leaves edict reward collectibles out of the total', () => {
    seedContent([
      ensureCollectible({ id: relicId, name: 'Relic' }),
      ensureCollectible({ id: 'vow' as CollectibleId, name: 'Vow' }),
      ensureExchangeNode({
        id: 'pond' as ExchangeNodeId,
        name: 'Pond',
        exchanges: [
          {
            kind: 'Collectible',
            requiredEdictId: 'edict' as EdictId,
            output: { collectibleId: 'vow' as CollectibleId },
            costs: [],
          },
        ],
      }),
    ]);
    seedGamestate((state) => {
      state.collectibles['vow' as CollectibleId] = { quantity: 1, foundAt: 1 };
    });

    expect(remembranceCollectibles()).toMatchObject({ current: 0, max: 1 });
  });

  it('leaves happening reward equipment out of the total', () => {
    seedContent([
      ensureEquipment({ id: swordId, name: 'Sword' }),
      ensureEquipment({ id: crownId, name: 'Crown' }),
      ensureExchangeNode({
        id: 'dig' as ExchangeNodeId,
        name: 'Dig',
        exchanges: [
          {
            kind: 'Reward',
            output: { equipmentId: crownId },
            costs: [{ itemId: oreId, required: 1 }],
          },
        ],
      }),
    ]);

    expect(remembranceEquipment()).toMatchObject({ current: 0, max: 1 });
  });

  it('leaves unobtainable content out of the total', () => {
    seedGamestate((state) => ledgerMark(state.discoveredMaterials, oreId));

    expect(remembranceMaterials()).toMatchObject({ current: 1, max: 1 });
  });

  it('only counts workers that can be rescued', () => {
    seedGamestate((state) => ledgerMark(state.discoveredWorkers, rescuedId));

    expect(remembranceWorkers()).toMatchObject({ current: 1, max: 1 });
  });

  it('counts completed tasks, claimed or not', () => {
    seedGamestate((state) => {
      state.tasks[taskId] = { progress: 0, completedAt: 5 };
    });

    expect(remembranceTasks()).toMatchObject({ current: 1, max: 2 });
  });
});

describe('remembranceDevelopment', () => {
  it('sums levels across every node of the type', () => {
    seedGamestate((state) => {
      state.shrines['Shrine A'] = { level: 2 };
      state.shrines['Shrine B'] = { level: 2 };
    });

    expect(remembranceDevelopment('shrine')).toMatchObject({
      name: 'Shrine Development',
      current: 4,
      max: 5,
    });
  });

  it('caps a stale level at the node max', () => {
    seedGamestate((state) => {
      state.outposts['Outpost'] = { level: 9 };
    });

    expect(remembranceDevelopment('outpost')).toMatchObject({
      current: 2,
      max: 2,
    });
  });

  it('treats an undeveloped node as level 0', () => {
    seedGamestate();

    expect(remembranceDevelopment('gathering')).toMatchObject({
      current: 0,
      max: 1,
    });
  });
});

describe('post-Fel content', () => {
  const forgetterId = 'forgetter' as CollectibleId;

  it('never counts toward Remembrance, even once Fel falls', () => {
    seedContent([
      ensureCollectible({ id: forgetterId, name: 'Memory of the Forgetter' }),
      ensureCollectible({ id: relicId, name: 'Relic', postFel: true }),
      ensureEquipment({ id: swordId, name: 'Sword', postFel: true }),
      ensureItem({ id: oreId, name: 'Ore', postFel: true }),
      ensureMonster({ id: goblinId, name: 'Goblin', postFel: true }),
      ensureWorker({ id: rescuedId, name: 'Rescued', postFel: true }),
      ensureTask({ id: taskId, name: 'Task', postFel: true }),
      ensureGathering({
        id: 'grove' as GatheringId,
        name: 'Grove',
        levels: [developmentLevel],
        invisibleUntilCollectibleIdsFound: [forgetterId],
      }),
    ]);
    seedGamestate((state) => {
      state.collectibles[forgetterId] = { quantity: 1, foundAt: 1 };
      state.collectibles[relicId] = { quantity: 1, foundAt: 1 };
    });

    expect(remembranceCollectibles().max).toBe(1);
    expect(
      [
        remembranceEquipment(),
        remembranceMaterials(),
        remembranceBestiary(),
        remembranceWorkers(),
        remembranceTasks(),
        remembranceDevelopment('gathering'),
      ].map((category) => category.max),
    ).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe('with a node type removed', () => {
  const removing = (type: WorldNodeType) =>
    seedGamestate((state) => {
      state.globalEffectSums.removedWorldNodeTypes[type] = true;
    });

  it('stops counting what only a removed node gives, keeping anything with another source', () => {
    seedContent([
      ensureEquipment({ id: swordId, name: 'Sword' }),
      ensureEquipment({ id: crownId, name: 'Crown' }),
      ensureItem({ id: oreId, name: 'Ore' }),
      ensureItem({ id: essenceId, name: 'Essence' }),
      ensureExchangeNode({
        id: 'exchange' as ExchangeNodeId,
        name: 'Exchange',
        exchanges: [
          ensureExchangeNodeExchange({
            kind: 'Equipment',
            input: { equipmentId: swordId },
            output: { equipmentId: crownId },
          }),
          {
            kind: 'Item',
            input: { itemId: oreId, required: 1 },
            output: { itemId: essenceId, quantity: 1 },
            costs: [],
          },
        ],
      }),
      ensureMonster({
        id: goblinId,
        name: 'Goblin',
        drops: [ensureDroppedReward({ itemId: essenceId })],
      }),
    ]);
    seedWorldNodes([{ name: 'Exchange', type: 'ExchangeNode' }]);

    seedGamestate();
    expect(remembranceEquipment().max).toBe(2);

    removing('ExchangeNode');
    expect(remembranceEquipment().max).toBe(1);
    expect(remembranceMaterials().max).toBe(2);
  });

  it('drops the development category of a removed node type', () => {
    removing('Outpost');

    expect(remembranceCategories().map((category) => category.name)).toEqual(
      expect.not.arrayContaining(['Outpost Development']),
    );
    expect(remembranceCategories().map((category) => category.name)).toEqual(
      expect.arrayContaining(['Shrine Development']),
    );
  });

  it('drops tasks set at a removed node', () => {
    seedContent([
      ensureTask({ id: taskId, name: 'Task' }),
      ensureTask({
        id: 'pray' as TaskId,
        name: 'Pray',
        requirement: { kind: 'ShrineLevel', nodeName: 'Shrine A', level: 1 },
      }),
    ]);
    seedWorldNodes([{ name: 'Shrine A', type: 'Shrine' }]);

    seedGamestate();
    expect(remembranceTasks().max).toBe(2);

    removing('Shrine');
    expect(remembranceTasks().max).toBe(1);
  });
});
