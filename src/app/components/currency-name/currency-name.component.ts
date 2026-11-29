import { TPipe } from '@pipes/t.pipe';
import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { DetailItemPreviewComponent } from '@components/detail-item-preview/detail-item-preview.component';
import { DetailMaterialSourcesComponent } from '@components/detail-material-sources/detail-material-sources.component';
import { FFFloatDeltaDirective } from '@ff/motion/ff-float-delta.directive';
import { getEntry } from '@helpers/content/content';
import { itemPreviewDisplay } from '@helpers/item/item-preview';
import { getMaterialQuantity } from '@helpers/item/materials';
import type { ItemContent, ItemId } from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { ffInjectTweenedNumber } from '@ff/motion/ff-tweened-number';

@Component({
  selector: 'app-currency-name',
  imports: [
    TPipe,
    DecimalPipe,
    FFAtlasImageComponent,
    DetailItemPreviewComponent,
    DetailMaterialSourcesComponent,
    TippyDirective,
    FFFloatDeltaDirective,
  ],
  host: {
    class: 'inline-flex gap-2 align-baseline',
  },
  template: `
    <div
      class="flex items-center"
      [tp]="detailed() ? detailedTooltip : label()"
      [tpPlacement]="'bottom'"
    >
      <div class="min-w-[16px] min-h-[16px] mr-2">
        <ff-atlas-image
          class="zoom-inline"
          spritesheet="item"
          [assetName]="icon()"
        />
      </div>

      @if (short()) {
        <span
          class="inline-block text-right tabular-nums relative"
          [class.text-error]="isMissing()"
          [style.min-width]="minWidth()"
          [ffFloatDelta]="amount()"
          [ffFloatDeltaEnabled]="animate()"
        >
          {{ displayAmount() | number: numberFormat() }}
        </span>
      } @else {
        <span>{{ label() }}</span>
      }
    </div>

    <ng-template #detailedTooltip>
      <app-detail-item-preview [display]="previewDisplay()">
        @if (showOwned()) {
          <div class="type-meta mt-2" [class.text-error]="isMissing()">
            {{
              'currencyName.owned'
                | t: { owned: (owned() | number), amount: (amount() | number) }
            }}
          </div>
        }
        <app-detail-material-sources [itemId]="type()" />
      </app-detail-item-preview>
    </ng-template>
  `,
  styles: ``,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CurrencyNameComponent {
  public type = input.required<ItemId>();
  public short = input(false);
  public amount = input(0);
  public minWidth = input('');
  public numberFormat = input('1.0-0');
  public animate = input(false);
  public detailed = input(false);
  public showOwned = input(false);

  public displayAmount = ffInjectTweenedNumber(
    () => this.amount(),
    () => this.animate(),
  );

  public itemData = computed(() => getEntry<ItemContent>(this.type())!);
  public icon = computed(() => this.itemData().sprite);
  public label = computed(() => this.itemData().name);
  public previewDisplay = computed(() =>
    itemPreviewDisplay('item', this.itemData()),
  );
  public owned = computed(() =>
    this.showOwned() ? getMaterialQuantity(this.type()) : 0,
  );
  public isMissing = computed(
    () => this.showOwned() && this.owned() < this.amount(),
  );
}
