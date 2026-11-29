import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';

// Stands in for the art of something the player hasn't discovered yet.
@Component({
  selector: 'ff-icon-unknown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFSlotIconBlankComponent, FFIconComponent],
  template: `
    <ff-slot-icon-blank>
      <ff-icon name="ffHelp" size="nav" class="opacity-50" />
    </ff-slot-icon-blank>
  `,
})
export class FFIconUnknownComponent {}
