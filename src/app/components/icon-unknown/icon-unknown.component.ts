import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IconComponent } from '@components/icon/icon.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';

@Component({
  selector: 'app-icon-unknown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFSlotIconBlankComponent, IconComponent],
  template: `
    <ff-slot-icon-blank>
      <app-icon name="gameHelp" size="nav" class="opacity-50" />
    </ff-slot-icon-blank>
  `,
})
export class IconUnknownComponent {}
