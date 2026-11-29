import { Directive, ElementRef, effect, inject, input } from '@angular/core';
import { FF_SPOTLIGHT_TARGET_CLICK } from '@ff/input/ff-tokens';
import {
  ffSpotlightTargetRegister,
  ffSpotlightTargetUnregister,
} from '@ff/spotlight/ff-spotlight-targets';

@Directive({
  selector: '[ffSpotlightTarget]',
  host: { '(click)': 'onClick()' },
})
export class FFSpotlightTargetDirective {
  private elementRef = inject(ElementRef);
  private onTargetClick = inject(FF_SPOTLIGHT_TARGET_CLICK, { optional: true });

  public ffSpotlightTarget = input.required<string>();

  constructor() {
    effect((onCleanup) => {
      const key = this.ffSpotlightTarget();
      ffSpotlightTargetRegister(key, this.elementRef);
      onCleanup(() => ffSpotlightTargetUnregister(key));
    });
  }

  public onClick(): void {
    void this.onTargetClick?.(this.ffSpotlightTarget());
  }
}
