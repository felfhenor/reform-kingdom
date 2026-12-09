import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { OptionRewardComponent } from '@components/option-reward/option-reward.component';
import type { WorkerAssignmentMaterialOption } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-option-worker-material',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-center justify-between gap-2 w-full min-w-0' },
  imports: [DecimalPipe, OptionRewardComponent, TPipe],
  template: `
    <app-option-reward [reward]="option()" />

    @if (option().disabledReason; as reason) {
      <span class="text-error text-sm shrink-0">{{ reason }}</span>
    } @else if (option().owned > 0) {
      <span class="badge badge-data text-sm shrink-0">
        {{
          'optionWorkerMaterial.owned' | t: { owned: (option().owned | number) }
        }}
      </span>
    }
  `,
})
export class OptionWorkerMaterialComponent {
  public option = input.required<WorkerAssignmentMaterialOption>();
}
