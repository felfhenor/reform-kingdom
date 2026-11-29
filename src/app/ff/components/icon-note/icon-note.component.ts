import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFAllowFocusDirective } from '@ff/focus/ff-allow-focus.directive';
import type { FFIconNoteColor } from '@ff/interfaces/ff-ui';
import { TippyDirective } from '@ngneat/helipopper';
import type { TippyContent } from '@ngneat/helipopper/config';

// A warning or note on a list row, as an icon with the details in a tooltip.
@Component({
  selector: 'ff-icon-note',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFIconComponent, TippyDirective, FFAllowFocusDirective],
  host: { class: 'inline-flex shrink-0' },
  template: `
    <ff-icon
      [name]="
        color() === 'info' ? 'tablerInfoCircle' : 'tablerExclamationCircle'
      "
      size="row"
      [class.text-info]="color() === 'info'"
      [class.text-warning]="color() === 'warning'"
      [class.text-error]="color() === 'error'"
      ffAllowFocus
      [tp]="text()"
      [tpPlacement]="placement()"
      [attr.aria-label]="label()"
    />
  `,
})
export class FFIconNoteComponent {
  public text = input.required<TippyContent>();
  public color = input<FFIconNoteColor>('warning');
  public placement = input<'top' | 'right' | 'bottom' | 'left'>('top');

  protected label = computed(() => {
    const text = this.text();
    return typeof text === 'string' ? text : null;
  });
}
