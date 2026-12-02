import { computed, Directive, input } from '@angular/core';
import { getOption } from '@helpers/state-options';
import type { GameOption } from '@interfaces';
import { hostBinding } from 'ngxtension/host-binding';

@Directive({
  selector: '[appShowIfOption]',
})
export class ShowIfOptionDirective {
  public appShowIfOption = input.required<GameOption>();

  public hidden = hostBinding(
    'class.hidden',
    computed(() => !getOption(this.appShowIfOption())),
  );
}
