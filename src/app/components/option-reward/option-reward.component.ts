import {
  ChangeDetectionStrategy,
  Component,
  effect,
  type ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { FFAtlasImageComponent, FFSlotIconBlankComponent } from '@felfhenor/ui';
import type { DropRarity, RewardContentInfo } from '@interfaces';
import { AnimationService } from '@services/animation.service';

@Component({
  selector: 'app-option-reward',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-center gap-2 min-w-0' },
  imports: [FFAtlasImageComponent, FFSlotIconBlankComponent],
  template: `
    <span #slot class="inline-flex">
      <ff-slot-icon-blank class="zoom-row">
        <ff-atlas-image
          [spritesheet]="reward().spritesheet"
          [assetName]="reward().sprite"
        />
      </ff-slot-icon-blank>
    </span>
    <span class="truncate">{{ reward().name }}</span>
  `,
})
export class OptionRewardComponent {
  private anim = inject(AnimationService);

  public reward = input.required<RewardContentInfo>();
  public sparkle = input<DropRarity>();

  private slot = viewChild.required<ElementRef<HTMLElement>>('slot');

  constructor() {
    effect((onCleanup) => {
      const rarity = this.sparkle();
      if (!rarity) return;
      onCleanup(this.anim.rewardSparkle(this.slot().nativeElement, rarity));
    });
  }
}
