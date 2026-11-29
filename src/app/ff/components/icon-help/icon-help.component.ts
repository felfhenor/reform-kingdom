import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { TippyDirective } from '@ngneat/helipopper';
import type { TippyContent } from '@ngneat/helipopper/config';

// A help icon whose tooltip explains the thing next to it.
@Component({
  selector: 'ff-icon-help',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFIconComponent, TippyDirective],
  host: { class: 'inline-flex' },
  template: `
    <ff-icon
      name="ffHelp"
      size="inline"
      class="text-lighter"
      [tp]="text()"
      [tpPlacement]="placement()"
    />
  `,
})
export class FFIconHelpComponent {
  public text = input.required<TippyContent>();
  public placement = input<'top' | 'right' | 'bottom' | 'left'>('top');
}
