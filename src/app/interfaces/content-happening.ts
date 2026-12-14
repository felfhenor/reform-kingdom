import type { AtlasedImage, HasSprite } from '@interfaces/artable';
import type { EncounterId } from '@interfaces/content-encounter';
import type { ExchangeNodeId } from '@interfaces/content-exchangenode';
import type { GlobalEffectId } from '@interfaces/content-globaleffect';
import type { ItemId } from '@interfaces/content-item';
import type { RegionId } from '@interfaces/content-region';
import type { TaskRequirementStateBased } from '@interfaces/content-task';
import type { CostItem } from '@interfaces/cost';
import type { DroppedReward, HasRarity } from '@interfaces/droppable';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { HappeningSlotTag } from '@interfaces/tiled-map';
import type { HasPostFel } from '@interfaces/traits';

export type HappeningId = Branded<string, 'HappeningId'>;

// What the party does at an occupied slot.
export type HappeningKind = 'Fight' | 'Exchange' | 'Choice';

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

export type HappeningConditionOwnItem = {
  kind: 'OwnItem';
  itemId: ItemId;
  quantity: number;
};

export type HappeningConditionResolveHappening = {
  kind: 'ResolveHappening';
  happeningId: HappeningId;
};

// Set by a Choice result for the rest of the run.
export type HappeningConditionFlag = {
  kind: 'HappeningFlag';
  flag: string;
};

export type HappeningChoiceGlobalEffect = {
  globalEffectId: GlobalEffectId;
  duration: number;
};

export type HappeningChoiceResult = {
  weight: number;
  description: string;
  rewards: DroppedReward[];
  globalEffects: HappeningChoiceGlobalEffect[];
  setFlags: string[];
  removeHappeningIds: HappeningId[];
  // A map-less Fight happening that takes over the slot; empty for no fight.
  happeningId: HappeningId | '';
};

export type HappeningChoiceOption = {
  name: string;
  costs: CostItem[];
  results: HappeningChoiceResult[];
};

export type HappeningChoiceOutcome = 'ok' | 'invalid' | 'unaffordable' | 'full';

export type HappeningCondition =
  | TaskRequirementStateBased
  | HappeningConditionFlag
  | HappeningConditionClearNode
  | HappeningConditionSealRegion
  | HappeningConditionVisitMap
  | HappeningConditionResolveHappening
  | HappeningConditionOwnItem;

// Placed into a free RandomEvent slot on one of `maps` until resolved.
export type HappeningContent = IsContentItem &
  HasPostFel &
  HasRarity &
  HasSprite & {
    id: HappeningId;
    __type: 'happening';

    kind: HappeningKind;
    // Fight only.
    encounterId: EncounterId;
    // Exchange only; the merchant leaves after one trade.
    exchangeNodeId: ExchangeNodeId;

    // Choice only; description is shown in the node panel.
    description: string;
    prompt: string;
    options: HappeningChoiceOption[];

    spritesheet: AtlasedImage;

    maps: string[];

    // Empty for any RandomEvent slot on `maps`.
    slotNames: string[];

    // Picked over the map's other free slots when one has it; empty for any.
    preferredTag: HappeningSlotTag | '';

    // Rolled once when one of `maps` is first visited, instead of by the timed pool.
    firstVisit: boolean;

    unlockConditions: HappeningCondition[];

    // Non-empty makes it spawn the tick these are all met, instead of from a pool.
    spawnConditions: HappeningCondition[];

    // Spawns in the slot of the choice that set its HappeningFlag, waiting for it if taken.
    spawnInPlace: boolean;

    // Ticks on the map before expiring; 0 stays until resolved.
    lifetime: number;
    onExpire: HappeningExpiry;

    // HappeningFlags unset when it leaves the map, so the chain that spawned it can run again.
    clearFlags: string[];

    // Ticks after returning to the pool before it can spawn again.
    poolCooldown: number;

    // Kept out of item sources, so what it gives stays a surprise.
    hideRewards: boolean;

    // When the fight is cleared or the trade is made.
    onResolve: HappeningExpiry;

    // Logged on spawn, {{ region }} is the spawn slot's region; empty spawns quietly.
    announcement: string;

    // Logged when it leaves without being beaten; empty leaves quietly.
    leaveMessage: string;
  };
