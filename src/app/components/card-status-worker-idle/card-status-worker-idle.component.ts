import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FFAtlasAnimationComponent } from '@ff/components/atlas-animation/atlas-animation.component';
import { CardStatusBubbleComponent } from '@components/card-status-bubble/card-status-bubble.component';
import { workerPageOpen } from '@helpers/engine/ui';
import type { WorkerIdleStatusEntry } from '@interfaces';
import { FFAllowFocusDirective } from '@ff/focus/ff-allow-focus.directive';

@Component({
  selector: 'app-card-status-worker-idle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFAllowFocusDirective,
    TPipe,
    FFAtlasAnimationComponent,
    CardStatusBubbleComponent,
  ],
  templateUrl: './card-status-worker-idle.component.html',
  styleUrl: './card-status-worker-idle.component.scss',
})
export class CardStatusWorkerIdleComponent {
  public entry = input.required<WorkerIdleStatusEntry>();
  public expanded = input<boolean>(false);

  public goToWorker() {
    workerPageOpen(this.entry().workerId);
  }
}
