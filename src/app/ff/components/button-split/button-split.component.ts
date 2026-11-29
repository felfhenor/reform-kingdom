import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { FFButtonMenuComponent } from '@ff/components/button-menu/button-menu.component';
import { FFButtonComponent } from '@ff/components/button/button.component';
import type { FFSplitButtonOption } from '@ff/interfaces/ff-ui';

@Component({
  selector: 'ff-button-split',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFButtonMenuComponent, FFButtonComponent],
  templateUrl: './button-split.component.html',
})
export class FFButtonSplitComponent<T> {
  public label = input.required<string>();
  public color = input<'primary' | 'neutral'>('neutral');
  public options = input.required<FFSplitButtonOption<T>[]>();
  public menuAriaLabel = input.required<string>();

  public main = output<void>();
  public picked = output<T>();

  protected colorClass = computed(() =>
    this.color() === 'primary' ? 'btn-primary' : 'btn-neutral',
  );
}
