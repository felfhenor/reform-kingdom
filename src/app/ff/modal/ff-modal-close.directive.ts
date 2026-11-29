import { Directive } from '@angular/core';
import { ffModalCloseTop } from '@ff/modal/ff-modal-stack';

@Directive({
  selector: '[ffModalClose]',
  host: {
    '(click)': 'ffModalCloseTop()',
  },
})
export class FFModalCloseDirective {
  protected readonly ffModalCloseTop = ffModalCloseTop;
}
