import { Directive, inject, input } from '@angular/core';
import { FF_BUTTON_FEEDBACK } from '@ff/input/ff-tokens';
import type { FFSfxTrigger, FFSoundName } from '@ff/interfaces/ff-input';

@Directive({
  selector: '[ffSfx]',
  host: {
    '(click)': 'click()',
    '(mouseenter)': 'hover()',
  },
})
export class FFSfxDirective {
  private readonly feedback = inject(FF_BUTTON_FEEDBACK, { optional: true });

  public ffSfx = input.required<FFSoundName>();
  public ffSfxOffset = input<number>(0);
  public ffSfxTrigger = input<FFSfxTrigger[]>(['click']);

  protected click(): void {
    if (!this.ffSfxTrigger().includes('click')) return;
    this.feedback?.click(this.ffSfx(), this.ffSfxOffset());
  }

  protected hover(): void {
    if (!this.ffSfxTrigger().includes('hover')) return;
    this.feedback?.hover(this.ffSfxOffset());
  }
}
