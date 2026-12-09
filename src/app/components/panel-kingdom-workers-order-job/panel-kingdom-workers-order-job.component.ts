import { DecimalPipe } from '@angular/common';
import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { FFButtonComponent, FFIconComponent } from '@felfhenor/ui';
import { workerCombatPower } from '@helpers/worker/worker-combat';
import { kingdomWorkerStatsForLevel } from '@helpers/worker/worker-progression';
import type { WorkerAssignmentKind, WorkerContent } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';
import { AnimationService } from '@services/animation.service';

@Component({
  selector: 'app-panel-kingdom-workers-order-job',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, FFButtonComponent, FFIconComponent, TPipe],
  templateUrl: './panel-kingdom-workers-order-job.component.html',
})
export class PanelKingdomWorkersOrderJobComponent {
  private anim = inject(AnimationService);

  public content = input<WorkerContent>();
  public level = input.required<number>();
  public kinds = input.required<WorkerAssignmentKind[]>();
  public selected = input.required<WorkerAssignmentKind>();
  public active = input<WorkerAssignmentKind>();
  public pending = input(false);
  public kindSelected = output<WorkerAssignmentKind>();

  public stats = computed(() => {
    const content = this.content();
    return content
      ? kingdomWorkerStatsForLevel(content, this.level())
      : undefined;
  });

  public combatPower = computed(() => {
    const content = this.content();
    return content ? workerCombatPower(content, this.level()) : 0;
  });

  public onBadgeEnter(event: AnimationCallbackEvent): void {
    this.anim.fadeIn(event.target);
  }

  public onBadgeLeave(event: AnimationCallbackEvent): void {
    this.anim
      .fadeOut(event.target)
      .then(() => event.animationComplete())
      .catch(() => event.animationComplete());
  }
}
