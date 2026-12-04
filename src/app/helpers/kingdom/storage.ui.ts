import { getEntry } from '@helpers/content/content';
import { contentDescription, contentName } from '@helpers/i18n/i18n-content';
import { discoveredMaterialsState, materialsState } from '@helpers/state-game';
import type {
  ItemContent,
  MaterialId,
  StorageMaterialEntry,
  StorageTab,
} from '@interfaces';
import { orderBy } from 'es-toolkit/compat';

export function getStorageMaterials(): StorageMaterialEntry[] {
  const materials = materialsState();
  const discoveredMaterials = discoveredMaterialsState();

  const entries = Object.keys(materials)
    .map((id) => {
      const item = getEntry<ItemContent>(id);
      const entry = materials[id as MaterialId];
      const quantity = entry?.quantity ?? 0;
      // sort by first-ever discovery, not `entry.foundAt` - that resets whenever
      // a material dips to 0 and is regained, which reorders the grid mid-idle
      const foundAt = discoveredMaterials[id as MaterialId]?.foundAt ?? 0;
      return item && quantity > 0 ? { item, quantity, foundAt } : undefined;
    })
    .filter((entry): entry is StorageMaterialEntry => !!entry);

  return orderBy(entries, [(entry) => entry.foundAt], ['desc']);
}

export function filterStorageMaterials(
  entries: StorageMaterialEntry[],
  searchText: string,
): StorageMaterialEntry[] {
  const text = searchText.trim().toLowerCase();
  if (text === '') return entries;

  return entries.filter((entry) => {
    if (contentName(entry.item).toLowerCase().includes(text)) return true;
    if (contentDescription(entry.item).toLowerCase().includes(text)) {
      return true;
    }

    return false;
  });
}

export function storageEntriesForTab(
  entries: StorageMaterialEntry[],
  tab: StorageTab,
): StorageMaterialEntry[] {
  const keyItems = tab === 'keyItems';
  return entries.filter((entry) => entry.item.keyItem === keyItems);
}
