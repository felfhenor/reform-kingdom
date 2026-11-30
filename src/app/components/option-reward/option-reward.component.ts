import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FFAtlasImageComponent, FFSlotIconBlankComponent } from '@felfhenor/ui';
import type { RewardContentInfo } from '@interfaces';

@Component({
  selector: 'app-option-reward',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-center gap-2' },
  imports: [FFAtlasImageComponent, FFSlotIconBlankComponent],
  template: `
    <ff-slot-icon-blank class="zoom-row">
      <ff-atlas-image
        [spritesheet]="reward().spritesheet"
        [assetName]="reward().sprite"
      />
    </ff-slot-icon-blank>
    <span>{{ reward().name }}</span>
  `,
})
export class OptionRewardComponent {
  public reward = input.required<RewardContentInfo>();
}
