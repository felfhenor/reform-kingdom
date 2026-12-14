import { isFelDefeated } from '@helpers/lore/outro';
import { isPostFelNodeContent } from '@helpers/lore/post-fel';
import {
  worldNodeByName,
  worldNodeCollectibleGateIds,
} from '@helpers/world-node/world-nodes';
import type { WorldNodeEntry } from '@interfaces';

export function isPostFelNode(entry: WorldNodeEntry): boolean {
  return isPostFelNodeContent({
    invisibleUntilCollectibleIdsFound: worldNodeCollectibleGateIds(entry),
  });
}

// For systems that ignore node gates by design, such as town workers.
export function isWorldNodeNameRevealed(nodeName: string): boolean {
  const entry = worldNodeByName(nodeName);
  return !entry || !isPostFelNode(entry) || isFelDefeated();
}
