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
import type { MuseumEquipmentEntry } from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { FFAllowFocusDirective } from '@ff/focus/ff-allow-focus.directive';
import { FFIconUnknownComponent } from '@ff/components/icon-unknown/icon-unknown.component';

@Component({
  selector: 'app-slot-museum-equipment',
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
  templateUrl: './slot-museum-equipment.component.html',
  styleUrl: './slot-museum-equipment.component.scss',
})
export class SlotMuseumEquipmentComponent {
  public entry = input.required<MuseumEquipmentEntry>();

  public display = computed(() =>
    itemPreviewDisplay('equipment', this.entry().equipment),
  );
}
