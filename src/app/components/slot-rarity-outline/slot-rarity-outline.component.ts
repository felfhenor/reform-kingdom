import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { IconItemPreviewComponent } from '@components/icon-item-preview/icon-item-preview.component';
import { FFSlotIconBlankComponent } from '@felfhenor/ui';
import type { AtlasedImage, HasRarity, HasSprite } from '@interfaces';

@Component({
  selector: 'app-slot-rarity-outline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFSlotIconBlankComponent, IconItemPreviewComponent],
  templateUrl: './slot-rarity-outline.component.html',
  styleUrl: './slot-rarity-outline.component.scss',
  host: { '[class]': 'classList()' },
})
export class SlotRarityOutlineComponent {
  public entry = input.required<HasRarity & HasSprite>();
  public spritesheet = input.required<AtlasedImage>();
  public isAnimated = input<boolean>(false);
  public backdropSprite = input<string>();

  protected classList = computed(
    () =>
      `outline-2 ${this.entry() ? `outline-${this.entry().rarity}` : 'outline-gray-500'}`,
  );
}
