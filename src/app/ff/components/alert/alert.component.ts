import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { FFAlertColor } from '@ff/interfaces/ff-ui';

@Component({
  selector: 'ff-alert',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.role]': 'role()',
    class: 'alert',
    '[class.alert-info]': "color() === 'info'",
    '[class.alert-success]': "color() === 'success'",
    '[class.alert-warning]': "color() === 'warning'",
    '[class.alert-error]': "color() === 'error'",
  },
  template: '<ng-content />',
})
export class FFAlertComponent {
  public color = input<FFAlertColor>('info');
  // 'alert' interrupts screen readers; steady notices and status lines that change often should be 'status' or none.
  public role = input<'alert' | 'status' | null>('alert');
}
