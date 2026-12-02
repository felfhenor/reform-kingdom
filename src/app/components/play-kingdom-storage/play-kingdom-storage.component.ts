import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { SlotStorageItemComponent } from '@components/slot-storage-item/slot-storage-item.component';
import { FFPagePagedGridComponent } from '@felfhenor/ui';
import {
  filterStorageMaterials,
  getStorageMaterials,
} from '@helpers/kingdom/storage.ui';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-play-kingdom-storage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonKingdomBackComponent,
    TPipe,
    FFPagePagedGridComponent,
    SlotStorageItemComponent,
  ],
  templateUrl: './play-kingdom-storage.component.html',
  styleUrl: './play-kingdom-storage.component.scss',
})
export class PlayKingdomStorageComponent {
  public filterFn = filterStorageMaterials;

  public materials = computed(() => getStorageMaterials());
}
