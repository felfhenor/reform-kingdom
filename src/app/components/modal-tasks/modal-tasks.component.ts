import { TPipe } from '@pipes/t.pipe';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { FFFocusRowDirective } from '@ff/focus/ff-focus-row.directive';
import { FFFocusSkipDirective } from '@ff/focus/ff-focus-skip.directive';
import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { BarProgressComponent } from '@components/bar-progress/bar-progress.component';
import { CurrencyCostComponent } from '@components/currency-cost/currency-cost';
import { IconComponent } from '@components/icon/icon.component';
import { ModalComponent } from '@components/modal/modal.component';
import { TextNumberTweenComponent } from '@components/text-number-tween/text-number-tween.component';
import { ListReflowDirective } from '@directives/list-reflow.directive';
import { FFSlotButtonContainerComponent } from '@ff/components/slot-button-container/slot-button-container.component';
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
    BarProgressComponent,
    ListReflowDirective,
    CurrencyCostComponent,
    DecimalPipe,
    FFButtonComponent,
    FFFocusRowDirective,
    FFFocusSkipDirective,
    IconComponent,
    ModalComponent,
    FFSlotButtonContainerComponent,
    TextNumberTweenComponent,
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
