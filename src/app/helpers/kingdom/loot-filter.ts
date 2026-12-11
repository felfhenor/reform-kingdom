import { ledgerMark } from '@felfhenor/core';
import { LOOT_FILTER_AUTO_SELL_PERCENT } from '@helpers/config';
import { contentExists, getEntry } from '@helpers/content/content';
import { rollDropAffixIds } from '@helpers/item/affix';
import { newEquipmentItem } from '@helpers/item/equipment';
import { gainGold } from '@helpers/item/materials';
import { addArmoryItems, equipmentSellValue } from '@helpers/kingdom/armory';
import {
  armoryState,
  globalEffectSumsState,
  lootFiltersState,
  updateGamestate,
} from '@helpers/state-game';
import type {
  EquipmentContent,
  EquipmentId,
  EquipmentItem,
  LootDropOutcome,
  LootFilterSettings,
  LootSource,
} from '@interfaces';

export function equipmentPassesLootFilter(
  content: EquipmentContent,
  filters: LootFilterSettings,
  source: LootSource,
  armory: EquipmentItem[],
): boolean {
  if (!filters.sellFromSources[source]) return true;
  if (filters.exceptEquipment.includes(content.id)) return true;
  if (!filters.keepRarities[content.rarity]) return false;
  if (content.levelRequirement < filters.minimumItemLevel) return false;
  if (!filters.keepEquipmentTypes[content.type]) return false;
  return !equipmentAtArmoryLimit(content.id, armory, filters.maxInArmory);
}

function equipmentAtArmoryLimit(
  equipmentId: EquipmentId,
  armory: EquipmentItem[],
  maxInArmory?: number,
): boolean {
  if (maxInArmory === undefined) return false;
  const copies = armory.filter((item) => item.equipmentId === equipmentId);
  return copies.length >= maxInArmory;
}

export function equipmentAutoSells(
  equipmentId: EquipmentId,
  source: LootSource,
): boolean {
  const content = getEntry<EquipmentContent>(equipmentId);
  return (
    !!content &&
    !equipmentPassesLootFilter(
      content,
      lootFiltersState(),
      source,
      armoryState(),
    )
  );
}

// A drop that fails the filter is sold before it ever reaches the armory,
// so only a *kept* drop can be lost to a full armory (NoRoom).
export function armoryAddLootDrop(
  equipmentId: EquipmentId,
  source: LootSource,
): LootDropOutcome {
  let outcome: LootDropOutcome = { kind: 'NoRoom' };

  updateGamestate((state) => {
    const content = getEntry<EquipmentContent>(equipmentId);
    if (!content) {
      const admitted = addArmoryItems(
        state,
        equipmentId,
        [newEquipmentItem(equipmentId)],
        true,
      );
      outcome = admitted[0] ? { kind: 'UnknownContent' } : { kind: 'NoRoom' };
      return state;
    }

    const sums = globalEffectSumsState();
    const item = newEquipmentItem(
      equipmentId,
      source === 'Combat'
        ? rollDropAffixIds(content, sums.cursedDrops, sums.dropExtraAffixes)
        : rollDropAffixIds(content, false, sums.craftedExtraAffixes),
    );

    if (
      !equipmentPassesLootFilter(
        content,
        state.lootFilters,
        source,
        state.armory,
      )
    ) {
      ledgerMark(state.discoveredEquipment, equipmentId);

      const goldEarned = Math.round(
        equipmentSellValue({ item, content }) * LOOT_FILTER_AUTO_SELL_PERCENT,
      );
      gainGold(state, goldEarned);

      outcome = { kind: 'AutoSold', content, goldEarned };
      return state;
    }

    const admitted = addArmoryItems(state, equipmentId, [item], true);
    outcome = admitted[0] ? { kind: 'Kept', content } : { kind: 'NoRoom' };
    return state;
  });

  return outcome;
}

export function pruneInvalidLootFilters(
  filters: LootFilterSettings,
): LootFilterSettings {
  return {
    ...filters,
    exceptEquipment: filters.exceptEquipment.filter(contentExists),
  };
}
