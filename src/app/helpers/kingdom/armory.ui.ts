import { analyticsSendDesignEvent } from '@helpers/engine/analytics';
import { enumLabel, i18nLocale, tPlural } from '@helpers/i18n/i18n';
import {
  contentDescription,
  contentNameById,
} from '@helpers/i18n/i18n-content';
import { equipmentItemAffixes } from '@helpers/item/affix';
import { itemPreviewDisplay } from '@helpers/item/item-preview';
import {
  filterBySearchWords,
  itemPreviewSearchTerms,
} from '@helpers/item/item-search';
import { gainGold, goldCoinId } from '@helpers/item/materials';
import {
  tradeEquipmentItemLogPart,
  tradeGoodsLogPart,
  tradeLog,
} from '@helpers/item/trade';
import { armoryEntriesFor, equipmentSellValue } from '@helpers/kingdom/armory';
import {
  armoryWarningTier,
  syncArmoryGlobalEffects,
} from '@helpers/kingdom/armory-global-effects';
import { updateGamestate } from '@helpers/state-game';
import {
  type AdventureLogRewardPart,
  type ArmoryFillColor,
  type ArmoryWarningTier,
  type EquipmentArmoryEntry,
  type EquipmentItemId,
  EquipmentTypeToSlot,
} from '@interfaces';
import { sum } from 'es-toolkit/compat';

// Matches each warning effect's icon tint.
const ARMORY_TIER_FILL_COLOR: Record<ArmoryWarningTier, ArmoryFillColor> = {
  Encumbered: 'success',
  Overburdened: 'warning',
  'Over Capacity': 'error',
};

// Literal class names so Tailwind's scanner picks them up.
const ARMORY_BADGE_CLASS: Record<ArmoryFillColor, string> = {
  muted: 'badge-data',
  success: 'badge-success',
  warning: 'badge-warning',
  error: 'badge-error',
};

const ARMORY_STATUS_DOT_CLASS: Record<ArmoryFillColor, string | undefined> = {
  muted: undefined,
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
};

export function armoryFillColor(
  armorySize: number,
  cap: number,
): ArmoryFillColor {
  const tier = armoryWarningTier(armorySize, cap);
  return tier ? ARMORY_TIER_FILL_COLOR[tier] : 'muted';
}

export function armoryBadgeClass(armorySize: number, cap: number): string {
  return ARMORY_BADGE_CLASS[armoryFillColor(armorySize, cap)];
}

export function armoryStatusDotClass(
  armorySize: number,
  cap: number,
): string | undefined {
  return ARMORY_STATUS_DOT_CLASS[armoryFillColor(armorySize, cap)];
}

function armoryEntrySearchText(entry: EquipmentArmoryEntry): string {
  const preview = itemPreviewDisplay('equipment', entry.content, entry.item);
  const infusionNames = entry.item.infusedItemIds
    .map((itemId) => (itemId ? contentNameById(itemId) : undefined))
    .filter((name): name is string => !!name);

  return [
    ...itemPreviewSearchTerms(preview),
    enumLabel('equipmentType', entry.content.type),
    ...EquipmentTypeToSlot[entry.content.type].map((slot) =>
      enumLabel('equipmentSlot', slot),
    ),
    ...equipmentItemAffixes(entry.item).map(contentDescription),
    ...infusionNames,
  ].join(' ');
}

export function filterArmoryEntries(
  entries: EquipmentArmoryEntry[],
  searchText: string,
): EquipmentArmoryEntry[] {
  return filterBySearchWords(entries, searchText, armoryEntrySearchText);
}

function armorySoldLogPart(
  entries: EquipmentArmoryEntry[],
): AdventureLogRewardPart | undefined {
  if (entries.length === 1) {
    return tradeEquipmentItemLogPart(entries[0].item);
  }
  return {
    html: tPlural('armory.piecesOfEquipment', entries.length, {
      count: entries.length.toLocaleString(i18nLocale()),
    }),
  };
}

// Sells owned armory items atomically; stale ids are silently skipped. Returns total gold gained.
export async function sellEquipmentItems(
  equipmentItemIds: EquipmentItemId[],
): Promise<number> {
  const idsToSell = new Set(equipmentItemIds);
  let soldCount = 0;
  let soldPart: AdventureLogRewardPart | undefined;
  let totalGold = 0;

  await updateGamestate((state) => {
    const sold = armoryEntriesFor(
      state.armory.filter((item) => idsToSell.has(item.id)),
    );
    if (sold.length === 0) return state;

    soldCount = sold.length;
    soldPart = armorySoldLogPart(sold);
    totalGold = sum(sold.map((entry) => equipmentSellValue(entry)));
    state.armory = state.armory.filter((item) => !idsToSell.has(item.id));
    syncArmoryGlobalEffects(state);
    gainGold(state, totalGold);
    return state;
  });
  if (soldCount === 0) return 0;

  tradeLog(
    'Miscellaneous',
    'sold',
    [soldPart],
    [tradeGoodsLogPart({ itemId: goldCoinId() }, totalGold)],
  );
  analyticsSendDesignEvent('Kingdom:Armory:MassSell', soldCount);
  return totalGold;
}
