import type { CollectibleId } from '@interfaces/content-collectible';
import type { EdictId } from '@interfaces/content-edict';
import type { EquipmentId } from '@interfaces/content-equipment';
import type { HasNpcPortrait } from '@interfaces/content-npcportrait';
import type { CostItem, ItemQuantity } from '@interfaces/cost';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { HasNodeBackground } from '@interfaces/node-background';
import type { HasDescription } from '@interfaces/traits';
import type {
  WorldNodeAnimatable,
  WorldNodeHideable,
} from '@interfaces/world-nodes';

export type ExchangeNodeId = Branded<string, 'ExchangeNodeId'>;

export type ExchangeNodeEquipmentTarget = {
  equipmentId: EquipmentId;
};

export type ExchangeNodeCollectibleTarget = {
  collectibleId: CollectibleId;
};

// Swaps the base of an unequipped armory item - affixes and infusions carry over untouched.
export type ExchangeNodeEquipmentExchange = {
  kind: 'Equipment';
  input: ExchangeNodeEquipmentTarget;
  output: ExchangeNodeEquipmentTarget;
  costs: CostItem[];
};

export type ExchangeNodeItemExchange = {
  kind: 'Item';
  input: CostItem;
  output: ItemQuantity;
  costs: CostItem[];
};

// Sold once per run; with an edict, stocked only in runs whose Legacy has cleared it.
export type ExchangeNodeCollectibleExchange = {
  kind: 'Collectible';
  requiredEdictId?: EdictId;
  output: ExchangeNodeCollectibleTarget;
  costs: CostItem[];
};

// Pays its costs for a newly rolled piece of equipment.
export type ExchangeNodeRewardExchange = {
  kind: 'Reward';
  output: ExchangeNodeEquipmentTarget;
  costs: CostItem[];
};

export type ExchangeNodeExchange =
  | ExchangeNodeEquipmentExchange
  | ExchangeNodeItemExchange
  | ExchangeNodeCollectibleExchange
  | ExchangeNodeRewardExchange;

export type ExchangeNodeContent = IsContentItem &
  HasDescription &
  HasNpcPortrait &
  WorldNodeHideable &
  HasNodeBackground &
  WorldNodeAnimatable & {
    id: ExchangeNodeId;
    __type: 'exchangenode';

    // Shown in the exchange modal when the player owns no valid input.
    emptyText: string;

    // Label for the node's action button and each exchange's confirm button (e.g. "Purify").
    actionLabel: string;

    exchanges: ExchangeNodeExchange[];
  };

export type ExchangeResult =
  'ok' | 'missing' | 'unaffordable' | 'invalid' | 'full';
