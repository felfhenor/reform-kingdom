import { Component, input } from '@angular/core';
import type { FFCardPageSize } from '@ff/interfaces/ff-ui';

@Component({
  selector: 'ff-card-page',
  imports: [],
  templateUrl: './card-page.component.html',
  styleUrl: './card-page.component.scss',
})
export class FFCardPageComponent {
  public heightProfile = input<FFCardPageSize>('main');

  public isEmbeddedInModal = input<boolean>(false);
}
