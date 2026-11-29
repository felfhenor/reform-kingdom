import {
  booleanAttribute,
  computed,
  Directive,
  inject,
  input,
} from '@angular/core';
import { FFInputService } from '@ff/input/ff-input.service';

// Lets the D-pad land on something that isn't a control (e.g. a badge whose tooltip explains it); keyboard Tab still skips it.
@Directive({
  selector: '[ffAllowFocus]',
  host: { '[attr.tabindex]': 'isFocusable() ? 0 : null' },
})
export class FFAllowFocusDirective {
  private readonly ffInput = inject(FFInputService);

  public ffAllowFocus = input(true, { transform: booleanAttribute });

  protected isFocusable = computed(
    () => this.ffAllowFocus() && this.ffInput.mode() === 'gamepad',
  );
}
