import {
  chaosGatherRepair,
  chaosTableRepair,
} from '@helpers/chaos/chaos-table';
import {
  ensureGathering,
  ensureGatherResult,
} from '@helpers/content/ensure-gathernode';
import type { ChaosGatherTable, ChaosTable, GatheringId } from '@interfaces';
import { sortBy } from 'es-toolkit/compat';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';

function repair(table: ChaosTable<string>, removed: string[]) {
  return chaosTableRepair(table, (id) => !removed.includes(id));
}

describe('chaosTableRepair', () => {
  it.each([
    [
      'keeps a table whose ids all exist',
      { a: 'b', b: 'a' },
      [],
      { a: 'b', b: 'a' },
    ],
    [
      'gives the reward a removed slot held to the slot that pointed at the removed reward',
      { a: 'gone', gone: 'c', c: 'a' },
      ['gone'],
      { c: 'a', a: 'c' },
    ],
    [
      'drops a swap whose partner was removed, leaving the survivor as itself',
      { a: 'gone', gone: 'a' },
      ['gone'],
      {},
    ],
  ])('%s', (_title, table, removed, expected) => {
    expect(repair(table, removed)).toEqual(expected);
  });

  it('keeps every surviving id obtainable from exactly one slot after several removals', () => {
    const table = { a: 'x', x: 'b', b: 'y', y: 'c', c: 'd', d: 'a' };

    const repaired = repair(table, ['x', 'y']);
    const slots = sortBy(Object.keys(repaired));
    const rewards = sortBy(Object.values(repaired) as string[]);

    expect(rewards).toEqual(slots);
    expect(slots.every((id) => ['a', 'b', 'c', 'd'].includes(id))).toBe(true);
  });
});

describe('chaosGatherRepair', () => {
  const [woods, fields] = ['Woods', 'Fields'] as GatheringId[];
  const row = (gatheringId: GatheringId, index: number) => ({
    gatheringId,
    index,
  });
  const swapped: ChaosGatherTable = {
    [woods]: [row(fields, 0), row(woods, 1)],
    [fields]: [row(woods, 0)],
  };

  beforeEach(() => {
    seedContent([
      ensureGathering({
        id: woods,
        name: woods,
        gatherResults: [ensureGatherResult(), ensureGatherResult()],
      }),
      ensureGathering({
        id: fields,
        name: fields,
        gatherResults: [ensureGatherResult()],
      }),
    ]);
  });

  it.each([
    ['keeps a table that holds every row of its nodes once', swapped, swapped],
    [
      'resets a table naming a row content no longer has',
      { ...swapped, [fields]: [row(woods, 0), row(woods, 5)] },
      {},
    ],
    ['resets a table that lost a row', { ...swapped, [fields]: [] }, {}],
    [
      'resets a table that holds a row twice',
      { ...swapped, [fields]: [row(woods, 1)] },
      {},
    ],
    [
      'resets a table naming a node content no longer has',
      { ...swapped, ['Gone' as GatheringId]: [] },
      {},
    ],
  ])('%s', (_title, table, expected) => {
    expect(chaosGatherRepair(table)).toEqual(expected);
  });
});
