import { computed, Directive, input } from '@angular/core';
import { isRevealedAtLevel } from '@helpers/engine/feature-reveal';
import { hostBinding } from 'ngxtension/host-binding';

@Directive({
  selector: '[appHideUntilLevel]',
})
export class HideUntilLevelDirective {
  public appHideUntilLevel = input.required<number>();

  public hidden = hostBinding(
    'class.hidden',
    computed(() => !isRevealedAtLevel(this.appHideUntilLevel())),
  );
}
