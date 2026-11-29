import { formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
} from '@angular/core';
import type { FFBadgeCountColor } from '@ff/interfaces/ff-ui';

// A count next to a title, written x/y with no spaces; the unit is only for titles that don't imply it.
@Component({
  selector: 'ff-badge-count',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'badge badge-sm tabular-nums',
    '[class.badge-data]': "color() === 'data'",
    '[class.badge-warning]': "color() === 'warning'",
    '[class.badge-error]': "color() === 'error'",
    '[textContent]': 'text()',
  },
  template: '',
})
export class FFBadgeCountComponent {
  private readonly locale = inject(LOCALE_ID);

  public current = input.required<number>();
  public max = input<number>();
  public unit = input<string>();
  public color = input<FFBadgeCountColor>('data');

  protected text = computed(() => {
    const format = (value: number) => formatNumber(value, this.locale, '1.0-0');
    const max = this.max();
    const count =
      max === undefined
        ? format(this.current())
        : `${format(this.current())}/${format(max)}`;
    const unit = this.unit();
    return unit ? `${count} ${unit}` : count;
  });
}
