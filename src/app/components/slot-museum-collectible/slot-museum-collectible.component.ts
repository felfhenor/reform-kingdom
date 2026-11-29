import { TPipe } from '@pipes/t.pipe';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { DetailItemPreviewComponent } from '@components/detail-item-preview/detail-item-preview.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { itemPreviewDisplay } from '@helpers/item/item-preview';
import { museumCollectibleSourceLabel } from '@helpers/kingdom/museum.ui';
import { remembranceShowsCollectibleExcluded } from '@helpers/remembrance/remembrance.ui';
import type { MuseumCollectibleEntry } from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { FFAllowFocusDirective } from '@ff/focus/ff-allow-focus.directive';
import { FFIconUnknownComponent } from '@ff/components/icon-unknown/icon-unknown.component';

const MAX_DISPLAY_QUANTITY = 9999;

@Component({
  selector: 'app-slot-museum-collectible',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFIconUnknownComponent,
    FFAllowFocusDirective,
    TPipe,
    DetailItemPreviewComponent,
    TippyDirective,
    SlotRarityOutlineComponent,
    NgTemplateOutlet,
  ],
  templateUrl: './slot-museum-collectible.component.html',
  styleUrl: './slot-museum-collectible.component.scss',
})
export class SlotMuseumCollectibleComponent {
  public entry = input.required<MuseumCollectibleEntry>();

  public display = computed(() =>
    itemPreviewDisplay('collectible', this.entry().collectible),
  );

  public sourceLabel = computed(() =>
    museumCollectibleSourceLabel(this.entry()),
  );

  public isExcludedFromRemembrance = computed(() =>
    remembranceShowsCollectibleExcluded(this.entry().collectible.id),
  );

  public displayQuantity = computed(() => {
    const quantity = this.entry().quantity;
    return quantity > MAX_DISPLAY_QUANTITY
      ? `${MAX_DISPLAY_QUANTITY}+`
      : `${quantity}`;
  });
}
