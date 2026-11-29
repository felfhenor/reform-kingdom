import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  untracked,
} from '@angular/core';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFTextNumberTweenComponent } from '@ff/components/text-number-tween/text-number-tween.component';
import type { TaskRowViewModel } from '@interfaces';
import { AnimationService } from '@services/animation.service';
import type { JSAnimation } from 'animejs';

@Component({
  selector: 'app-row-task-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, FFIconComponent, FFTextNumberTweenComponent],
  templateUrl: './row-task-status.component.html',
  styleUrl: './row-task-status.component.scss',
})
export class RowTaskStatusComponent {
  private anim = inject(AnimationService);
  private el = inject<ElementRef<HTMLElement>>(ElementRef);

  public row = input.required<TaskRowViewModel>();

  private completeAnimations: JSAnimation[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() =>
      this.completeAnimations.forEach((a) => a.pause()),
    );

    let wasComplete: boolean | undefined;
    effect(() => {
      const isComplete = this.row().isComplete;
      untracked(() => {
        if (wasComplete === false && isComplete) this.playCompleted();
        wasComplete = isComplete;
      });
    });
  }

  private playCompleted(): void {
    const host = this.el.nativeElement;
    this.completeAnimations = [this.anim.pulse(host), this.anim.goldGlow(host)];
  }
}
