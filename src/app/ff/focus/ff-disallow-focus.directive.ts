import { booleanAttribute, Directive, input } from '@angular/core';

// Keeps keyboard Tab and the D-pad off this element and its contents (e.g. a dead combatant, a checkbox inside a button).
@Directive({
  selector: '[ffDisallowFocus]',
  host: {
    '[attr.tabindex]': 'ffDisallowFocus() ? -1 : null',
    '[class.ff-focus-skip]': 'ffDisallowFocus()',
  },
})
export class FFDisallowFocusDirective {
  public ffDisallowFocus = input(true, { transform: booleanAttribute });
}
