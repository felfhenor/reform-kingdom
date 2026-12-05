import type { Ledger } from '@felfhenor/core';
import type {
  HappeningChoiceOutcome,
  HappeningChoiceResult,
  HappeningId,
} from '@interfaces/content-happening';
import type { ResolvedDrop } from '@interfaces/droppable';

export type HappeningActive = {
  happeningId: HappeningId;
  spawnedAtTick: number;
};

export type GameStateHappenings = {
  // Keyed by RandomEvent slot node name.
  active: Record<string, HappeningActive>;
  // Never picked again this run: resolved or expired with Remove.
  removed: Ledger<HappeningId>;
  resolved: Ledger<HappeningId>;
  flags: Ledger;
  // The slot of the choice that last set each flag.
  flagSlots: Record<string, string>;
  // The tick each happening that returned to the pool can spawn again.
  cooldownUntil: Partial<Record<HappeningId, number>>;
  // Maps whose first-visit picks have been placed.
  firstVisitDoneMaps: Ledger;
  // 0 until the first tick seeds it.
  nextRollTick: number;
};

export type HappeningRemovedSlot = {
  slotName: string;
  happeningId: HappeningId;
};

// What a choice did, collected inside the write for the side effects after it.
export type HappeningChoiceApplied = {
  outcome: HappeningChoiceOutcome;
  result?: HappeningChoiceResult;
  drops: ResolvedDrop[];
  removedSlots: HappeningRemovedSlot[];
  spawnedId?: HappeningId;
};
