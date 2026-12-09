import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SpriteNodeComponent } from '@components/sprite-node/sprite-node.component';
import type { WorkerAssignmentNodeOption } from '@interfaces';
import { NodeNamePipe } from '@pipes/node-name.pipe';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-option-worker-node',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-center justify-between gap-2 w-full min-w-0' },
  imports: [DecimalPipe, NodeNamePipe, SpriteNodeComponent, TPipe],
  templateUrl: './option-worker-node.component.html',
})
export class OptionWorkerNodeComponent {
  public option = input.required<WorkerAssignmentNodeOption>();
  public label = input(false);
}
