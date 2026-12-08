import { miscellaneousMessageLog } from '@helpers/combat/combat-log';
import { getEntry } from '@helpers/content/content';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { notifyError } from '@helpers/engine/notify';
import { stateOwnedEquipmentItem } from '@helpers/hero/character-equipment';
import { i18nLabels, t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import {
  equipmentItemAffixes,
  equipmentItemDisplayName,
} from '@helpers/item/affix';
import { applyEquipmentReforge, isReforgeable } from '@helpers/item/reforge';
import { gamestate, updateGamestate } from '@helpers/state-game';
import type {
  DropRarity,
  EquipmentContent,
  EquipmentItem,
  EquipmentItemId,
  EquipmentReforgeResult,
} from '@interfaces';
import { RARITY_PRIORITY } from '@interfaces';
import { maxBy } from 'es-toolkit/compat';

export function isEquipmentItemReforgeable(item: EquipmentItem): boolean {
  const content = getEntry<EquipmentContent>(item.equipmentId);
  return !!content && isReforgeable(content);
}

export function reforgeMayDestroyGems(item: EquipmentItem): boolean {
  const baseSlots = getEntry<EquipmentContent>(item.equipmentId)?.slots ?? 0;
  return item.infusedItemIds.some(
    (itemId, index) => !!itemId && index >= baseSlots,
  );
}

export function reforgedBestAffixRarity(
  equipmentItemId: EquipmentItemId,
): DropRarity {
  const item = stateOwnedEquipmentItem(gamestate(), equipmentItemId);
  const affixes = item ? equipmentItemAffixes(item) : [];
  return (
    maxBy(affixes, (affix) => RARITY_PRIORITY[affix.rarity])?.rarity ?? 'Common'
  );
}

const REFORGE_ERRORS: Record<
  Exclude<EquipmentReforgeResult, 'ok'>,
  string
> = i18nLabels('reforge.error', [
  'missing',
  'unaffordable',
  'in-combat',
  'not-reforgeable',
]);

export async function equipmentReforge(
  equipmentItemId: EquipmentItemId,
): Promise<boolean> {
  let result = 'missing' as EquipmentReforgeResult;

  const item = stateOwnedEquipmentItem(gamestate(), equipmentItemId)!;
  const content = getEntry<EquipmentContent>(item.equipmentId);
  if (!content) return false;

  const oldName = equipmentItemDisplayName(item, contentName(content));

  await updateGamestate((state) => {
    result = applyEquipmentReforge(state, equipmentItemId);
    return state;
  });

  if (result !== 'ok') {
    notifyError(REFORGE_ERRORS[result]);
    return false;
  }

  const newItem = stateOwnedEquipmentItem(gamestate(), equipmentItemId)!;
  const newName = equipmentItemDisplayName(newItem, contentName(content));
  miscellaneousMessageLog(t('reforge.reforgedInto', { oldName, newName }));
  analyticsSendDesignEvent(
    `Kingdom:Reforge:${analyticsSafeSegment(content.name)}`,
  );

  return true;
}
