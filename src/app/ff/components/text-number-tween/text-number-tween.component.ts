import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ffInjectTweenedNumber } from '@ff/motion/ff-tweened-number';

@Component({
  selector: 'ff-text-number-tween',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tabular-nums' },
  template: '{{ displayValue() | number: format() }}',
})
export class FFTextNumberTweenComponent {
  public value = input.required<number>();
  public format = input('1.0-0');
  public animate = input(true);

  public displayValue = ffInjectTweenedNumber(
    () => this.value(),
    () => this.animate(),
  );
}
