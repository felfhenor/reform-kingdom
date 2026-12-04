import type { Ledger } from '@felfhenor/core';
import type { HappeningId } from '@interfaces/content-happening';

export type HappeningActive = {
  happeningId: HappeningId;
  spawnedAtTick: number;
};

export type GameStateHappenings = {
  // Keyed by RandomEvent slot node name.
  active: Record<string, HappeningActive>;
  // Never picked again this run: resolved, or expired with onExpire Remove.
  removed: Ledger<HappeningId>;
  resolved: Ledger<HappeningId>;
  // Maps whose first-visit picks have been placed.
  firstVisitDoneMaps: Ledger;
  // 0 until the first tick seeds it.
  nextRollTick: number;
};
