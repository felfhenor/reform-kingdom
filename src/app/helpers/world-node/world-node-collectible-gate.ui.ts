import { miscellaneousMessageLog } from '@helpers/combat/combat-log';
import { gatherVfxEmit } from '@helpers/engine/gather-vfx';
import { notifySuccess } from '@helpers/engine/notify';
import { t } from '@helpers/i18n/i18n';
import { nodeNameText } from '@helpers/i18n/i18n-content';
import {
  isWorldNodeDiscovered,
  worldNodeDiscover,
} from '@helpers/world-node/world-node-discovery';
import { isPostFelNode } from '@helpers/world-node/world-node-post-fel';
import { rewardContentInfo } from '@helpers/world-node/world-node-rewards';
import {
  isWorldNodeCollectibleGateMet,
  isWorldNodeHidden,
  worldNodeCollectibleGateIds,
} from '@helpers/world-node/world-nodes';
import type { WorldNodeEntry } from '@interfaces';

// Split out of world-nodes.ts so its pure lookups stay free of combat-log/notify.
// Reuses the discovery ledger to dedupe; skipped when also `hidden` so a click still owns the reveal.
export function worldNodeDiscoverIfCollectibleGateMet(
  entry: WorldNodeEntry,
): boolean {
  const gateIds = worldNodeCollectibleGateIds(entry);
  if (gateIds.length === 0) return false;
  if (isWorldNodeHidden(entry)) return false;
  if (isWorldNodeDiscovered(entry.nodeName)) return false;
  if (!isWorldNodeCollectibleGateMet(entry)) return false;

  worldNodeDiscover(entry.nodeName);
  // Post-Fel nodes appear unannounced.
  if (isPostFelNode(entry)) return true;

  miscellaneousMessageLog(
    t('worldNodeCollectibleGate.isNowAccessible', {
      nodeName: nodeNameText(entry.nodeName),
    }),
  );
  notifySuccess(
    t('worldNodeCollectibleGate.isNowAccessible2', {
      nodeName: nodeNameText(entry.nodeName),
    }),
  );

  gateIds.forEach((collectibleId) => {
    const info = rewardContentInfo({ collectibleId });
    if (info) gatherVfxEmit({ nodeName: entry.nodeName, ...info });
  });

  return true;
}
