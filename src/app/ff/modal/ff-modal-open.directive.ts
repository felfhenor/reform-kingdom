import { Directive, input } from '@angular/core';
import { ffModalOpen } from '@ff/modal/ff-modal-stack';
import type { FFModalId } from '@ff/interfaces/ff-modal';

@Directive({
  selector: '[ffModalOpen]',
  host: {
    '(click)': 'open()',
  },
})
export class FFModalOpenDirective {
  public ffModalOpen = input.required<FFModalId>();

  protected open(): void {
    ffModalOpen(this.ffModalOpen());
  }
}
