import { Component, computed, input } from '@angular/core';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import type { FFIconSize } from '@ff/interfaces/ff-icon';
import type { StatDisplayDimension } from '@interfaces';

@Component({
  selector: 'app-icon-dimension',
  imports: [FFIconComponent],
  template: `
    <ff-icon [size]="size()" [name]="icon()" [class]="color()"></ff-icon>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
    `,
  ],
})
export class IconDimensionComponent {
  public dimension = input.required<StatDisplayDimension>();
  public key = input.required<string>();
  public size = input<FFIconSize>('stat');

  public icon = computed(() => this.dimension().icon[this.key()]);
  public color = computed(() => this.dimension().color?.[this.key()] ?? '');
}
