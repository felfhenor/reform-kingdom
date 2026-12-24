import { miscellaneousMessageLog } from '@helpers/combat/combat-log';
import { gatherVfxEmit } from '@helpers/engine/gather-vfx';
import { notifySuccess, notifyWarning } from '@helpers/engine/notify';
import { t } from '@helpers/i18n/i18n';
import { nodeNameText } from '@helpers/i18n/i18n-content';
import {
  isWorldNodeDiscovered,
  worldNodeDiscover,
} from '@helpers/world-node/world-node-discovery';
import { worldNodeGateBlockedDescriptions } from '@helpers/world-node/world-node-gate.ui';
import { worldNodeGateBlockers } from '@helpers/world-node/world-node-gate-blocked';
import { isPostFelNode } from '@helpers/world-node/world-node-post-fel';
import { rewardContentInfo } from '@helpers/world-node/world-node-rewards';
import {
  isWorldNodeCollectibleGateMet,
  isWorldNodeHidden,
  worldNodeCollectibleGateIds,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type { WorldNodeEntry } from '@interfaces';

function worldNodeGateBlockedNotify(entry: WorldNodeEntry): void {
  const nodeName = nodeNameText(entry.nodeName);
  worldNodeGateBlockedDescriptions(entry).forEach((description) => {
    miscellaneousMessageLog(
      t('worldNodeCollectibleGate.blocked', { nodeName, description }),
    );
    notifyWarning(
      t('worldNodeCollectibleGate.blocked2', { nodeName, description }),
    );
  });
}

// Only gates already on the map; one still out of sight stays unannounced.
export function worldNodeGatesBlockedNotifyForFlags(flags: string[]): void {
  if (flags.length === 0) return;

  worldNodesOfType('CollectibleGate')
    .filter(
      (entry) =>
        isWorldNodeCollectibleGateMet(entry) &&
        worldNodeGateBlockers(entry).some(({ flag }) => flags.includes(flag)),
    )
    .forEach(worldNodeGateBlockedNotify);
}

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
