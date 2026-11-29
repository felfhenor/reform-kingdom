import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { RowStatSummaryComponent } from '@components/row-stat-summary/row-stat-summary.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import { getEntry } from '@helpers/content/content';
import { isInfusionMaterial } from '@helpers/item/equipment-bonus';
import { type ItemContent, type ItemId } from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';

@Component({
  selector: 'app-row-infused-materials',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    TPipe,
    ContentNamePipe,
    FFAtlasImageComponent,
    FFSlotIconBlankComponent,
    RowStatSummaryComponent,
    TippyDirective,
  ],
  templateUrl: './row-infused-materials.component.html',
  styleUrl: './row-infused-materials.component.scss',
})
export class RowInfusedMaterialsComponent {
  public infusedItemIds = input.required<(ItemId | null)[]>();
  public maxSlots = input.required<number>();
  public selectable = input<boolean>(false);
  public selectedSlotIndex = input<number>();
  public slotClick = output<number>();

  public slots = computed(() =>
    Array.from({ length: this.maxSlots() }, (_, index) => {
      const itemId = this.infusedItemIds()[index] ?? null;
      return {
        index,
        content: itemId ? getEntry<ItemContent>(itemId) : undefined,
      };
    }),
  );

  public isInfusable(content: ItemContent): boolean {
    return isInfusionMaterial(content);
  }
}
