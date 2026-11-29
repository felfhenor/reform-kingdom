import { ffCycleStep } from '@ff/input/ff-cycle-step';
import { describe, expect, it } from 'vitest';

describe('ffCycleStep', () => {
  it('steps forward and wraps past the end', () => {
    expect(ffCycleStep(['a', 'b', 'c'], 'b', 1)).toBe('c');
    expect(ffCycleStep(['a', 'b', 'c'], 'c', 1)).toBe('a');
  });

  it('steps back and wraps past the start', () => {
    expect(ffCycleStep(['a', 'b', 'c'], 'b', -1)).toBe('a');
    expect(ffCycleStep(['a', 'b', 'c'], 'a', -1)).toBe('c');
  });

  it('starts from the first item when the current one is missing', () => {
    expect(ffCycleStep(['a', 'b'], 'z', 1)).toBe('a');
  });
});
