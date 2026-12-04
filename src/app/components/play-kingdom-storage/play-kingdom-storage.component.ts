import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { SlotStorageItemComponent } from '@components/slot-storage-item/slot-storage-item.component';
import {
  FFButtonComponent,
  FFPagePagedGridComponent,
  FFTabDirective,
  FFTabsDirective,
  FFTriggerTabsDirective,
} from '@felfhenor/ui';
import {
  filterStorageMaterials,
  getStorageMaterials,
  storageEntriesForTab,
} from '@helpers/kingdom/storage.ui';
import type { StorageMaterialEntry, StorageTab } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-play-kingdom-storage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonKingdomBackComponent,
    TPipe,
    FFButtonComponent,
    FFPagePagedGridComponent,
    FFTabDirective,
    FFTabsDirective,
    FFTriggerTabsDirective,
    SlotStorageItemComponent,
  ],
  templateUrl: './play-kingdom-storage.component.html',
  styleUrl: './play-kingdom-storage.component.scss',
})
export class PlayKingdomStorageComponent {
  private grid =
    viewChild<FFPagePagedGridComponent<StorageMaterialEntry>>('grid');

  public filterFn = filterStorageMaterials;

  public activeTab = signal<StorageTab>('materials');

  private entries = computed(() => getStorageMaterials());
  public materials = computed(() =>
    storageEntriesForTab(this.entries(), 'materials'),
  );
  public keyItems = computed(() =>
    storageEntriesForTab(this.entries(), 'keyItems'),
  );

  public setTab(tab: StorageTab): void {
    this.activeTab.set(tab);
    this.grid()?.resetPage();
  }
}
