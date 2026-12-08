import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  viewChildren,
} from '@angular/core';
import { SlotRequirementComponent } from '@components/slot-requirement/slot-requirement.component';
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
import {
  taskNodeLocate,
  taskRowViewModels,
  tasksClaimableIds,
} from '@helpers/task/task.ui';
import { tasksClaim } from '@helpers/task/task-claim.ui';
import type { TaskId, WorldNodeEntry } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';
import { AnimationService } from '@services/animation.service';

@Component({
  selector: 'app-modal-tasks',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    FFBarProgressComponent,
    FFListReflowDirective,
    SlotRequirementComponent,
    DecimalPipe,
    FFButtonComponent,
    FFFocusRowDirective,
    FFFocusSkipDirective,
    FFIconComponent,
    FFModalComponent,
    FFTextNumberTweenComponent,
  ],
  templateUrl: './modal-tasks.component.html',
})
export class ModalTasksComponent {
  private anim = inject(AnimationService);

  private rowEls = viewChildren<ElementRef<HTMLElement>>('rowEl');

  public rows = computed(() => taskRowViewModels());
  public claimableTaskIds = computed(() => tasksClaimableIds());

  // Claimed rows sort to the bottom, so slots are snapshotted before the claim moves them.
  public claim(taskIds: TaskId[]): void {
    const bursts = this.captureBursts(taskIds);
    void tasksClaim(taskIds).then(() => bursts.forEach((play) => play(false)));
  }

  private captureBursts(
    taskIds: TaskId[],
  ): ((dialogClosing: boolean) => void)[] {
    const rowEls = this.rowEls();
    return this.rows().flatMap((row, i) => {
      if (!taskIds.includes(row.taskId) || !rowEls[i]) return [];
      const slots = rowEls[i].nativeElement.querySelectorAll<HTMLElement>(
        'app-slot-requirement',
      );
      return row.rewards.flatMap((reward, j) =>
        slots[j]
          ? [this.anim.captureRewardBurst(slots[j], reward.content.rarity)]
          : [],
      );
    });
  }

  public locateNode(node: WorldNodeEntry): void {
    taskNodeLocate(node);
  }
}
