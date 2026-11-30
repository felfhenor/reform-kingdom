import { TPipe } from '@pipes/t.pipe';
import {
  FFBarProgressComponent,
  FFButtonComponent,
  FFFocusRowDirective,
  FFFocusSkipDirective,
  FFIconComponent,
  FFListReflowDirective,
  FFModalComponent,
  FFTextNumberTweenComponent,
} from '@felfhenor/ui';
import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CurrencyCostComponent } from '@components/currency-cost/currency-cost';
import { tasksClaim } from '@helpers/task/task-claim.ui';
import {
  taskNodeLocate,
  taskRowViewModels,
  tasksClaimableIds,
} from '@helpers/task/task.ui';
import type { TaskId, WorldNodeEntry } from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';

@Component({
  selector: 'app-modal-tasks',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    FFBarProgressComponent,
    FFListReflowDirective,
    CurrencyCostComponent,
    DecimalPipe,
    FFButtonComponent,
    FFFocusRowDirective,
    FFFocusSkipDirective,
    FFIconComponent,
    FFModalComponent,
    FFTextNumberTweenComponent,
    TippyDirective,
  ],
  templateUrl: './modal-tasks.component.html',
})
export class ModalTasksComponent {
  public rows = computed(() => taskRowViewModels());
  public claimableTaskIds = computed(() => tasksClaimableIds());

  public claim(taskIds: TaskId[]): void {
    void tasksClaim(taskIds);
  }

  public locateNode(node: WorldNodeEntry): void {
    taskNodeLocate(node);
  }
}
