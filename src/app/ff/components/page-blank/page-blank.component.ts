import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FFCardPageComponent } from '@ff/components/card-page/card-page.component';

@Component({
  selector: 'ff-page-blank',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFCardPageComponent],
  template: `
    <ff-card-page heightProfile="full"></ff-card-page>
  `,
})
export class FFPageBlankComponent {}
