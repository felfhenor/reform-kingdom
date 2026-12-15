import { isCollectibleDiscovered } from '@helpers/item/collectibles';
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

// Town workers skip ordinary gates, but a post-Fel node waits for Fel and its own gates.
export function isWorldNodeNameRevealed(nodeName: string): boolean {
  const entry = worldNodeByName(nodeName);
  return (
    !entry ||
    !isPostFelNode(entry) ||
    (isFelDefeated() &&
      worldNodeCollectibleGateIds(entry).every(isCollectibleDiscovered))
  );
}
