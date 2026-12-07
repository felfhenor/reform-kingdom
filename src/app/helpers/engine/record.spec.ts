import { recordPrune } from '@felfhenor/core';
import { describe, expect, it } from 'vitest';

describe('recordPrune', () => {
  it('keeps only the keys the predicate accepts, without mutating the input', () => {
    const record = { a: { foundAt: 1 }, b: { foundAt: 2 } };

    expect(recordPrune(record, (key) => key === 'a')).toEqual({
      a: { foundAt: 1 },
    });
    expect(Object.keys(record)).toEqual(['a', 'b']);
  });
});
