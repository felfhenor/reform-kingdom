import { miscellaneousMessageLog } from '@helpers/combat/combat-log';
import { getEntry } from '@helpers/content/content';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { notifyError } from '@helpers/engine/notify';
import {
  applyCollectibleExchange,
  applyEquipmentExchange,
  applyItemExchange,
  applyRewardExchange,
  exchangeArmoryCandidates,
  exchangeCanAfford,
  exchangedEquipmentItem,
  exchangeHasInput,
  exchangeIsListed,
  exchangeNodeContent,
} from '@helpers/exchange/exchange';
import { happeningAtSlot } from '@helpers/happening/happening-slot';
import { happeningLeaveAfterTrade } from '@helpers/happening/happening-spawn';
import { i18nLabels, i18nNumber, t } from '@helpers/i18n/i18n';
import {
  contentName,
  contentNameById,
  contentText,
} from '@helpers/i18n/i18n-content';
import { equipmentItemDisplayName } from '@helpers/item/affix';
import { equippedItems } from '@helpers/item/equipment';
import { itemPreviewDisplay } from '@helpers/item/item-preview';
import {
  getMaterialQuantity,
  isMaterialDiscovered,
} from '@helpers/item/materials';
import { isEquipmentDiscovered } from '@helpers/kingdom/armory';
import { gamestate, updateGamestate } from '@helpers/state-game';
import { taskEventCollectibleGained } from '@helpers/task/task-events';
import type {
  CollectibleContent,
  EquipmentContent,
  EquipmentItem,
  EquipmentItemId,
  ExchangeInputHint,
  ExchangeNodeContent,
  ExchangeNodeEquipmentExchange,
  ExchangeNodeItemExchange,
  ExchangeResult,
  ExchangeRow,
  HappeningContent,
  IsContentItem,
  ItemContent,
} from '@interfaces';
import { sortBy, uniqBy } from 'es-toolkit/compat';

const EXCHANGE_ERRORS: Record<
  Exclude<ExchangeResult, 'ok'>,
  string
> = i18nLabels('exchange.error', [
  'missing',
  'unaffordable',
  'invalid',
  'full',
]);

// True when the swap would drop a socketed gem - compared against the actual swap so affix-granted sockets count.
export function exchangeMayDestroyGems(
  item: EquipmentItem,
  outputItem: EquipmentItem,
): boolean {
  return item.infusedItemIds
    .slice(outputItem.infusedItemIds.length)
    .some((itemId) => !!itemId);
}

// Every exchange the player could start right now - one row per matching armory instance for equipment.
export function exchangeRows(node: ExchangeNodeContent): ExchangeRow[] {
  const state = gamestate();

  const rows = node.exchanges.flatMap(
    (exchange, exchangeIndex): ExchangeRow[] => {
      if (!exchangeIsListed(state, node, exchange)) return [];

      const canAfford = exchangeCanAfford(state, exchange);
      if (exchange.kind === 'Collectible') {
        const collectible = getEntry<CollectibleContent>(
          exchange.output.collectibleId,
        );
        if (!collectible) return [];

        return [
          {
            kind: 'Collectible',
            outputName: contentName(collectible),
            exchangeIndex,
            display: itemPreviewDisplay('collectible', collectible),
            costs: exchange.costs,
            canAfford,
          },
        ];
      }

      if (exchange.kind === 'Reward') {
        const equipment = getEntry<EquipmentContent>(
          exchange.output.equipmentId,
        );
        if (!equipment) return [];

        return [
          {
            kind: 'Reward',
            outputName: contentName(equipment),
            exchangeIndex,
            display: itemPreviewDisplay('equipment', equipment),
            costs: exchange.costs,
            canAfford,
          },
        ];
      }

      if (exchange.kind === 'Item') {
        return [
          {
            kind: 'Item',
            inputContent: getEntry<ItemContent>(exchange.input.itemId)!,
            inputName: contentNameById(exchange.input.itemId) || 'UNKNOWN',
            outputContent: getEntry<ItemContent>(exchange.output.itemId)!,
            outputName: contentNameById(exchange.output.itemId) || 'UNKNOWN',
            exchangeIndex,
            exchange,
            canAfford,
            owned: getMaterialQuantity(exchange.input.itemId),
            outputOwned: getMaterialQuantity(exchange.output.itemId),
          },
        ];
      }

      const inputContent = getEntry<EquipmentContent>(
        exchange.input.equipmentId,
      );
      const outputContent = getEntry<EquipmentContent>(
        exchange.output.equipmentId,
      );
      if (!inputContent || !outputContent) return [];

      return exchangeArmoryCandidates(state, exchange).map((item) => {
        const outputItem = exchangedEquipmentItem(
          item,
          exchange.output.equipmentId,
        );

        return {
          kind: 'Equipment',
          exchangeIndex,
          item,
          inputContent,
          inputName: equipmentItemDisplayName(item, contentName(inputContent)),
          outputItem,
          outputContent,
          outputName: equipmentItemDisplayName(
            outputItem,
            contentName(outputContent),
          ),
          costs: exchange.costs,
          canAfford,
          losesGems: exchangeMayDestroyGems(item, outputItem),
        };
      });
    },
  );

  return sortBy(rows, (row) => row.outputName);
}

// True when a hero is wearing gear this node could exchange, but none of it is in the armory.
export function exchangeHasOnlyEquippedInputs(
  node: ExchangeNodeContent,
): boolean {
  const state = gamestate();
  const equippedIds = new Set(
    state.world.party.flatMap((character) =>
      equippedItems(character.equipment).map((item) => item.equipmentId),
    ),
  );

  return node.exchanges.some(
    (exchange) =>
      exchange.kind === 'Equipment' &&
      equippedIds.has(exchange.input.equipmentId) &&
      !exchangeHasInput(state, exchange),
  );
}

function exchangeInputHint(
  exchange: ExchangeNodeEquipmentExchange | ExchangeNodeItemExchange,
): ExchangeInputHint {
  const isEquipment = exchange.kind === 'Equipment';
  const id = isEquipment ? exchange.input.equipmentId : exchange.input.itemId;
  const content = getEntry<EquipmentContent | ItemContent>(id);

  return {
    id,
    discovered: isEquipment
      ? isEquipmentDiscovered(exchange.input.equipmentId)
      : isMaterialDiscovered(exchange.input.itemId),
    name: content ? contentName(content) : 'UNKNOWN',
    spritesheet: isEquipment ? 'equipment' : 'item',
    sprite: content?.sprite ?? '',
  };
}

// Each distinct input the node accepts, so an empty exchange still hints at what to bring.
export function exchangeInputHints(
  node: ExchangeNodeContent,
): ExchangeInputHint[] {
  const withInputs = node.exchanges.filter(
    (exchange) => exchange.kind === 'Equipment' || exchange.kind === 'Item',
  );
  return uniqBy(withInputs.map(exchangeInputHint), 'id');
}

export function exchangeNodeActionLabel(node: ExchangeNodeContent): string {
  return contentText(node, 'actionLabel');
}

export function exchangeNodeEmptyText(node: ExchangeNodeContent): string {
  return contentText(node, 'emptyText');
}

function exchangeVerb(node?: ExchangeNodeContent): string {
  return node ? exchangeNodeActionLabel(node) : '';
}

// A merchant happening leaves after its trade, so callers capture `node` and `happening` before the write.
function exchangeFinish(
  nodeName: string,
  node: ExchangeNodeContent | undefined,
  happening: HappeningContent | undefined,
  outputId: string,
): void {
  const outputName = getEntry<IsContentItem>(outputId)?.name ?? 'UNKNOWN';
  analyticsSendDesignEvent(
    `World:Exchange:${analyticsSafeSegment(node?.name ?? nodeName)}:${analyticsSafeSegment(outputName)}`,
  );
  if (happening) happeningLeaveAfterTrade(happening, nodeName);
}

export async function exchangePerformEquipment(
  nodeName: string,
  exchangeIndex: number,
  equipmentItemId: EquipmentItemId,
): Promise<boolean> {
  const item = gamestate().armory.find((owned) => owned.id === equipmentItemId);
  const inputContent = item
    ? getEntry<EquipmentContent>(item.equipmentId)
    : undefined;
  if (!item || !inputContent) {
    notifyError(EXCHANGE_ERRORS.missing);
    return false;
  }

  const oldName = equipmentItemDisplayName(item, contentName(inputContent));
  const node = exchangeNodeContent(nodeName);
  const happening = happeningAtSlot(nodeName);
  let result = 'invalid' as ExchangeResult;

  await updateGamestate((state) => {
    result = applyEquipmentExchange(
      state,
      nodeName,
      exchangeIndex,
      equipmentItemId,
    );
    return state;
  });

  if (result !== 'ok') {
    notifyError(EXCHANGE_ERRORS[result]);
    return false;
  }

  const newItem = gamestate().armory.find(
    (owned) => owned.id === equipmentItemId,
  )!;
  const outputContent = getEntry<EquipmentContent>(newItem.equipmentId)!;
  const newName = equipmentItemDisplayName(newItem, contentName(outputContent));
  miscellaneousMessageLog(
    t('exchange.became', {
      action: exchangeVerb(node),
      oldName,
      newName,
    }),
  );
  exchangeFinish(nodeName, node, happening, outputContent.id);

  return true;
}

export async function exchangePerformItem(
  nodeName: string,
  exchangeIndex: number,
): Promise<boolean> {
  const node = exchangeNodeContent(nodeName);
  const happening = happeningAtSlot(nodeName);
  let result = 'invalid' as ExchangeResult;

  await updateGamestate((state) => {
    result = applyItemExchange(state, nodeName, exchangeIndex);
    return state;
  });

  if (result !== 'ok') {
    notifyError(EXCHANGE_ERRORS[result]);
    return false;
  }

  const exchange = node?.exchanges[exchangeIndex];
  if (exchange?.kind !== 'Item') return true;

  const inputName = contentNameById(exchange.input.itemId) ?? 'UNKNOWN';
  const outputName = contentNameById(exchange.output.itemId) ?? 'UNKNOWN';
  miscellaneousMessageLog(
    t('exchange.xBecameX', {
      action: exchangeVerb(node),
      required: i18nNumber(exchange.input.required),
      inputName,
      quantity: i18nNumber(exchange.output.quantity),
      outputName,
    }),
  );
  exchangeFinish(nodeName, node, happening, exchange.output.itemId);

  return true;
}

// Collectible and Reward exchanges have no input, only an output to grant.
export async function exchangePerformOutput(
  nodeName: string,
  exchangeIndex: number,
): Promise<boolean> {
  const node = exchangeNodeContent(nodeName);
  const exchange = node?.exchanges[exchangeIndex];
  if (exchange?.kind !== 'Collectible' && exchange?.kind !== 'Reward') {
    return false;
  }

  const happening = happeningAtSlot(nodeName);
  const apply =
    exchange.kind === 'Collectible'
      ? applyCollectibleExchange
      : applyRewardExchange;
  let result = 'invalid' as ExchangeResult;

  await updateGamestate((state) => {
    result = apply(state, nodeName, exchangeIndex);
    return state;
  });

  if (result !== 'ok') {
    notifyError(EXCHANGE_ERRORS[result]);
    return false;
  }

  const outputId =
    exchange.kind === 'Collectible'
      ? exchange.output.collectibleId
      : exchange.output.equipmentId;
  const name = contentNameById(outputId) ?? 'UNKNOWN';
  miscellaneousMessageLog(
    t('exchange.received', { action: exchangeVerb(node), name }),
  );
  exchangeFinish(nodeName, node, happening, outputId);
  if (exchange.kind === 'Collectible') {
    void taskEventCollectibleGained(exchange.output.collectibleId);
  }

  return true;
}
