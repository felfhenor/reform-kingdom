import type { ItemContent } from '@interfaces/content-item';

export type StorageTab = 'materials' | 'keyItems';

export type StorageMaterialEntry = {
  item: ItemContent;
  quantity: number;
  foundAt: number;
};
