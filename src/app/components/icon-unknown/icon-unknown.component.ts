import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';

@Component({
  selector: 'app-icon-unknown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFSlotIconBlankComponent, FFIconComponent],
  template: `
    <ff-slot-icon-blank>
      <ff-icon name="gameHelp" size="nav" class="opacity-50" />
    </ff-slot-icon-blank>
  `,
})
export class IconUnknownComponent {}
