import { getEntry } from '@helpers/content/content';
import { t } from '@helpers/i18n/i18n';
import { contentText } from '@helpers/i18n/i18n-content';
import { museumCollectibleEntry } from '@helpers/kingdom/museum.ui';
import { worldNodeGateRequiredIds } from '@helpers/world-node/world-node-gate';
import {
  worldNodeGateBlockers,
  worldNodeGateUnobtainableIds,
} from '@helpers/world-node/world-node-gate-blocked';
import { worldNodeCollectibleGate } from '@helpers/world-node/world-nodes';
import type {
  CollectibleContent,
  MuseumCollectibleEntry,
  WorldNodeEntry,
} from '@interfaces';

export function worldNodeGateMissingCollectibleEntries(
  entry: WorldNodeEntry,
): MuseumCollectibleEntry[] {
  return worldNodeGateRequiredIds(entry)
    .map((id) => getEntry<CollectibleContent>(id))
    .filter((collectible): collectible is CollectibleContent => !!collectible)
    .map(museumCollectibleEntry)
    .filter((collectible) => !collectible.discovered);
}

export function worldNodeGateBlockedDescriptions(
  entry: WorldNodeEntry,
): string[] {
  const gate = worldNodeCollectibleGate(entry);
  if (!gate) return [];

  const active = worldNodeGateBlockers(entry);
  const flagged = active.map(({ collectibleId }) => collectibleId);
  const edictOnly = worldNodeGateUnobtainableIds(entry).some(
    (collectibleId) => !flagged.includes(collectibleId),
  );
  return [
    ...(gate.blockedBy ?? []).flatMap((blocker, index) =>
      active.includes(blocker)
        ? [contentText(gate, `blockedBy.${index}.description`)]
        : [],
    ),
    ...(edictOnly ? [t('worldNodeCollectibleGate.unobtainable')] : []),
  ];
}
