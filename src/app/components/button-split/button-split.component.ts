import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { ButtonMenuComponent } from '@components/button-menu/button-menu.component';
import { SFXDirective } from '@directives/sfx.directive';
import type { SplitButtonOption } from '@interfaces';

@Component({
  selector: 'app-button-split',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonMenuComponent, SFXDirective],
  templateUrl: './button-split.component.html',
})
export class ButtonSplitComponent<T> {
  public label = input.required<string>();
  public color = input<'primary' | 'neutral'>('neutral');
  public options = input.required<SplitButtonOption<T>[]>();
  public menuAriaLabel = input.required<string>();

  public main = output<void>();
  public picked = output<T>();

  protected colorClass = computed(() =>
    this.color() === 'primary' ? 'btn-primary' : 'btn-neutral',
  );
}
