import type { HasSprite } from '@interfaces/artable';
import type { EncounterId } from '@interfaces/content-encounter';
import type { RegionId } from '@interfaces/content-region';
import type { TaskRequirementStateBased } from '@interfaces/content-task';
import type { HasRarity } from '@interfaces/droppable';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { HasDescription } from '@interfaces/traits';

export type HappeningId = Branded<string, 'HappeningId'>;

// What the party does at an occupied slot.
export type HappeningKind = 'Fight';

export type HappeningExpiry = 'Remove' | 'ReturnToPool';

export type HappeningConditionClearNode = {
  kind: 'ClearNode';
  nodeName: string;
};

export type HappeningConditionSealRegion = {
  kind: 'SealRegion';
  regionId: RegionId;
};

export type HappeningConditionVisitMap = {
  kind: 'VisitMap';
  mapName: string;
};

export type HappeningConditionResolveHappening = {
  kind: 'ResolveHappening';
  happeningId: HappeningId;
};

export type HappeningCondition =
  | TaskRequirementStateBased
  | HappeningConditionClearNode
  | HappeningConditionSealRegion
  | HappeningConditionVisitMap
  | HappeningConditionResolveHappening;

// Placed into a free RandomEvent slot on one of `maps` until resolved. `sprite` is from the monster sheet.
export type HappeningContent = IsContentItem &
  HasDescription &
  HasRarity &
  HasSprite & {
    id: HappeningId;
    __type: 'happening';

    kind: HappeningKind;
    // Fight only.
    encounterId: EncounterId;

    maps: string[];

    // Empty for any RandomEvent slot on `maps`.
    slotNames: string[];

    // Rolled once when one of `maps` is first visited, instead of by the timed pool.
    firstVisit: boolean;

    unlockConditions: HappeningCondition[];

    // Non-empty makes it spawn the tick these are all met, instead of from a pool.
    spawnConditions: HappeningCondition[];

    // Ticks on the map before expiring; 0 stays until resolved.
    lifetime: number;
    onExpire: HappeningExpiry;

    // Notified wherever the party is on spawn; empty spawns quietly.
    announcement: string;
  };
