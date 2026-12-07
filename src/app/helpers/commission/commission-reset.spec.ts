import { mostRecentCommissionResetAt } from '@helpers/commission/commission-reset';
import { describe, expect, it } from 'vitest';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const BOUNDARY = Date.UTC(2024, 0, 15, 9, 0, 0); // 3AM UTC-6 = 9AM UTC, Jan 15 2024

describe('mostRecentCommissionResetAt', () => {
  it.each([
    [
      "returns today's boundary when now is after it",
      { now: BOUNDARY + 60 * 60 * 1000, expected: BOUNDARY },
    ],
    [
      "returns today's boundary when now is exactly at it",
      { now: BOUNDARY, expected: BOUNDARY },
    ],
    [
      "returns yesterday's boundary when now is before today's",
      { now: BOUNDARY - 60 * 60 * 1000, expected: BOUNDARY - ONE_DAY_MS },
    ],
  ])('%s', (_title, { now, expected }) => {
    expect(mostRecentCommissionResetAt(now)).toBe(expected);
  });
});
