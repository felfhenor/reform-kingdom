import { ledgerHas } from '@felfhenor/core';
import { isCollectibleDiscovered } from '@helpers/item/collectibles';
import { isUnobtainableThisRun } from '@helpers/item/obtainable-this-run';
import { happeningsState } from '@helpers/state-game';
import { worldNodeGateRequiredIds } from '@helpers/world-node/world-node-gate';
import { worldNodeCollectibleGate } from '@helpers/world-node/world-nodes';
import type {
  CollectibleGateBlocker,
  CollectibleId,
  WorldNodeEntry,
} from '@interfaces';
import { uniq } from 'es-toolkit/compat';

// A blocker stops counting once its collectible is held.
export function worldNodeGateBlockers(
  entry: WorldNodeEntry,
): CollectibleGateBlocker[] {
  const flags = happeningsState().flags;
  return (worldNodeCollectibleGate(entry)?.blockedBy ?? []).filter(
    (blocker) =>
      ledgerHas(flags, blocker.flag) &&
      !isCollectibleDiscovered(blocker.collectibleId),
  );
}

// Missing requirements this run's edicts leave with no source.
export function worldNodeGateUnobtainableIds(
  entry: WorldNodeEntry,
): CollectibleId[] {
  return worldNodeGateRequiredIds(entry).filter(
    (collectibleId) =>
      !isCollectibleDiscovered(collectibleId) &&
      isUnobtainableThisRun({ collectibleId }),
  );
}

export function worldNodeGateLostCollectibleIds(
  entry: WorldNodeEntry,
): CollectibleId[] {
  return uniq([
    ...worldNodeGateBlockers(entry).map(({ collectibleId }) => collectibleId),
    ...worldNodeGateUnobtainableIds(entry),
  ]);
}
