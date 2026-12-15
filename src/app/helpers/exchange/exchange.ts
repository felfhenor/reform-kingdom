import { ledgerHas, ledgerMark } from '@felfhenor/core';
import { getEntriesByType, getEntry } from '@helpers/content/content';
import {
  exchangeIsEdictCleared,
  exchangeIsGoldPriced,
} from '@helpers/exchange/exchange-content';
import { isHappeningMerchantNode } from '@helpers/happening/happening-content';
import {
  happeningResolveInState,
  nodeContentKey,
} from '@helpers/happening/happening-slot';
import { applyCollectibleGrant } from '@helpers/item/collectibles';
import { equipmentItemSlotCount } from '@helpers/item/infusion';
import { applyResolvedDropToState } from '@helpers/item/loot';
import { applyMaterialDelta } from '@helpers/item/materials';
import { isContentRevealed } from '@helpers/lore/post-fel';
import {
  stateCanAffordCost,
  worldNodeSpendCost,
} from '@helpers/world-node/world-node-cost';
import type {
  CollectibleId,
  CostItem,
  EdictId,
  EquipmentId,
  EquipmentItem,
  EquipmentItemId,
  ExchangeNodeCollectibleExchange,
  ExchangeNodeContent,
  ExchangeNodeEquipmentExchange,
  ExchangeNodeExchange,
  ExchangeNodeItemExchange,
  ExchangeResult,
  GameState,
  HasPostFel,
  IsContentItem,
  ItemId,
} from '@interfaces';

export function exchangeNodeContent(
  nodeName: string,
): ExchangeNodeContent | undefined {
  const content = getEntry<ExchangeNodeContent>(nodeContentKey(nodeName));
  return content?.__type === 'exchangenode' ? content : undefined;
}

// Armory only - equipped gear must be unequipped before it can be exchanged.
export function exchangeArmoryCandidates(
  state: GameState,
  exchange: ExchangeNodeEquipmentExchange,
): EquipmentItem[] {
  return state.armory.filter(
    (item) => item.equipmentId === exchange.input.equipmentId,
  );
}

// Whether the player owns the exchange's input - costs are checked separately so unaffordable exchanges still show.
export function exchangeHasInput(
  state: GameState,
  exchange: ExchangeNodeEquipmentExchange | ExchangeNodeItemExchange,
): boolean {
  if (exchange.kind === 'Equipment') {
    return exchangeArmoryCandidates(state, exchange).length > 0;
  }

  return (
    (state.materials[exchange.input.itemId]?.quantity ?? 0) >=
    exchange.input.required
  );
}

// Swaps only the base - never rerolls or adds affixes. Gems beyond the new base's slot count are dropped so they stop granting bonuses.
export function exchangedEquipmentItem(
  item: EquipmentItem,
  outputEquipmentId: EquipmentId,
): EquipmentItem {
  const swapped: EquipmentItem = { ...item, equipmentId: outputEquipmentId };
  swapped.infusedItemIds = item.infusedItemIds.slice(
    0,
    equipmentItemSlotCount(swapped),
  );

  return swapped;
}

function mergedCosts(costs: CostItem[]): CostItem[] {
  const byItem = new Map<ItemId, number>();
  costs.forEach((cost) =>
    byItem.set(cost.itemId, (byItem.get(cost.itemId) ?? 0) + cost.required),
  );
  return [...byItem].map(([itemId, required]) => ({ itemId, required }));
}

// Item exchanges consume their input alongside the costs; the input may also be listed in costs, so sum per item.
function exchangeTotalCosts(exchange: ExchangeNodeExchange): CostItem[] {
  return exchange.kind === 'Item'
    ? mergedCosts([...exchange.costs, exchange.input])
    : exchange.costs;
}

export function exchangeIsCollectibleStocked(
  state: GameState,
  exchange: ExchangeNodeCollectibleExchange,
): boolean {
  return (
    exchangeIsEdictCleared(state.legacyClearedEdicts, exchange) &&
    !ledgerHas(state.collectibles, exchange.output.collectibleId)
  );
}

// A post-Fel output stays off an older exchange's list until Fel falls.
export function exchangeOutputIsRevealed(
  state: GameState,
  exchange: ExchangeNodeExchange,
): boolean {
  const output = getEntry<HasPostFel & IsContentItem>(
    exchange.kind === 'Collectible'
      ? exchange.output.collectibleId
      : exchange.kind === 'Item'
        ? exchange.output.itemId
        : exchange.output.equipmentId,
  );
  return !output || isContentRevealed(output, state);
}

export function exchangeIsOffered(
  state: GameState,
  exchange: ExchangeNodeExchange,
): boolean {
  if (!exchangeOutputIsRevealed(state, exchange)) return false;
  if (exchange.kind === 'Collectible') {
    return exchangeIsCollectibleStocked(state, exchange);
  }
  return exchange.kind === 'Reward' || exchangeHasInput(state, exchange);
}

// A merchant's gold-priced stock shows (unaffordable) before the player can pay.
export function exchangeIsListed(
  state: GameState,
  node: ExchangeNodeContent,
  exchange: ExchangeNodeExchange,
): boolean {
  const merchantStock =
    isHappeningMerchantNode(node.id) && exchangeIsGoldPriced(exchange);
  return (
    (merchantStock && exchangeOutputIsRevealed(state, exchange)) ||
    exchangeIsOffered(state, exchange)
  );
}

// Each edict reward collectible mapped to the edicts that can stock it (any one is enough).
export function exchangeEdictRewardRequiredEdicts(): Map<
  CollectibleId,
  EdictId[]
> {
  const required = new Map<CollectibleId, EdictId[]>();
  getEntriesByType<ExchangeNodeContent>('exchangenode').forEach((node) => {
    node.exchanges.forEach((exchange) => {
      if (exchange.kind !== 'Collectible' || !exchange.requiredEdictId) return;

      const edicts = required.get(exchange.output.collectibleId) ?? [];
      required.set(exchange.output.collectibleId, [
        ...edicts,
        exchange.requiredEdictId,
      ]);
    });
  });

  return required;
}

// Their stock depends on the Legacy, so they sit outside Remembrance.
export function exchangeEdictRewardCollectibleIds(): Set<CollectibleId> {
  return new Set(exchangeEdictRewardRequiredEdicts().keys());
}

// Each run grants only one of a choice of happening rewards, so these sit outside Remembrance.
export function exchangeRewardEquipmentIds(): Set<EquipmentId> {
  return new Set(
    getEntriesByType<ExchangeNodeContent>('exchangenode').flatMap((node) =>
      node.exchanges.flatMap((exchange) =>
        exchange.kind === 'Reward' ? [exchange.output.equipmentId] : [],
      ),
    ),
  );
}

// Non-edict collectibles are always available; edict rewards only when this run's Legacy cleared one of their edicts.
export function exchangeIsCollectibleAvailableThisRun(
  legacyClearedEdicts: EdictId[],
  collectibleId: CollectibleId,
): boolean {
  const required = exchangeEdictRewardRequiredEdicts().get(collectibleId);
  if (!required) return true;

  return required.some((edictId) => legacyClearedEdicts.includes(edictId));
}

export function exchangeCanAfford(
  state: GameState,
  exchange: ExchangeNodeExchange,
): boolean {
  return stateCanAffordCost(state, exchangeTotalCosts(exchange));
}

function exchangeAt<K extends ExchangeNodeExchange['kind']>(
  nodeName: string,
  exchangeIndex: number,
  kind: K,
): Extract<ExchangeNodeExchange, { kind: K }> | undefined {
  const exchange = exchangeNodeContent(nodeName)?.exchanges[exchangeIndex];
  return exchange?.kind === kind
    ? (exchange as Extract<ExchangeNodeExchange, { kind: K }>)
    : undefined;
}

// Re-validates against live state since a UI-triggered write is deferred past the click's own checks.
export function applyEquipmentExchange(
  state: GameState,
  nodeName: string,
  exchangeIndex: number,
  equipmentItemId: EquipmentItemId,
): ExchangeResult {
  const exchange = exchangeAt(nodeName, exchangeIndex, 'Equipment');
  if (!exchange) return 'invalid';

  const armoryIndex = state.armory.findIndex(
    (item) => item.id === equipmentItemId,
  );
  const item = state.armory[armoryIndex];
  if (!item) return 'missing';
  if (item.equipmentId !== exchange.input.equipmentId) return 'invalid';
  if (!exchangeCanAfford(state, exchange)) return 'unaffordable';

  state.armory[armoryIndex] = exchangedEquipmentItem(
    item,
    exchange.output.equipmentId,
  );
  worldNodeSpendCost(state, exchange.costs);
  ledgerMark(state.discoveredEquipment, exchange.output.equipmentId);
  happeningResolveInState(state, nodeName);

  return 'ok';
}

export function applyItemExchange(
  state: GameState,
  nodeName: string,
  exchangeIndex: number,
): ExchangeResult {
  const exchange: ExchangeNodeItemExchange | undefined = exchangeAt(
    nodeName,
    exchangeIndex,
    'Item',
  );
  if (!exchange) return 'invalid';
  if (!exchangeHasInput(state, exchange)) return 'missing';
  if (!exchangeCanAfford(state, exchange)) return 'unaffordable';

  worldNodeSpendCost(state, exchangeTotalCosts(exchange));
  applyMaterialDelta(state, exchange.output.itemId, exchange.output.quantity);
  happeningResolveInState(state, nodeName);

  return 'ok';
}

export function applyCollectibleExchange(
  state: GameState,
  nodeName: string,
  exchangeIndex: number,
): ExchangeResult {
  const exchange = exchangeAt(nodeName, exchangeIndex, 'Collectible');
  if (!exchange || !exchangeIsCollectibleStocked(state, exchange)) {
    return 'invalid';
  }
  if (!exchangeCanAfford(state, exchange)) return 'unaffordable';

  worldNodeSpendCost(state, exchange.costs);
  applyCollectibleGrant(state, exchange.output.collectibleId, 1);
  happeningResolveInState(state, nodeName);

  return 'ok';
}

export function applyRewardExchange(
  state: GameState,
  nodeName: string,
  exchangeIndex: number,
): ExchangeResult {
  const exchange = exchangeAt(nodeName, exchangeIndex, 'Reward');
  if (!exchange) return 'invalid';
  if (!exchangeCanAfford(state, exchange)) return 'unaffordable';

  const drop = { kind: 'Equipment' as const, ...exchange.output };
  if (!applyResolvedDropToState(state, drop)) return 'full';

  worldNodeSpendCost(state, exchange.costs);
  happeningResolveInState(state, nodeName);

  return 'ok';
}
