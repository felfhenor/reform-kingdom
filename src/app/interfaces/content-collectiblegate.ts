import type { CollectibleId } from '@interfaces/content-collectible';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { HasNodeBackground } from '@interfaces/node-background';
import type { HasDescription } from '@interfaces/traits';
import type {
  WorldNodeAnimatable,
  WorldNodeHideable,
} from '@interfaces/world-nodes';

export type CollectibleGateId = Branded<string, 'CollectibleGateId'>;

// Once the flag is set, the collectible can no longer be found this run.
export type CollectibleGateBlocker = {
  flag: string;
  collectibleId: CollectibleId;
  description: string;
};

export type CollectibleGateContent = IsContentItem &
  HasDescription &
  WorldNodeHideable &
  HasNodeBackground &
  WorldNodeAnimatable & {
    id: CollectibleGateId;
    __type: 'collectiblegate';

    // Impassable until every listed collectible has been found.
    requiredCollectibleIds: CollectibleId[];

    blockedBy?: CollectibleGateBlocker[];
  };
