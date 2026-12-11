import { chaosTableRepair } from '@helpers/chaos/chaos-table';
import type { ChaosTable } from '@interfaces';
import { sortBy } from 'es-toolkit/compat';
import { describe, expect, it } from 'vitest';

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
