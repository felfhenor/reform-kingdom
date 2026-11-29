import { NodeNamePipe } from '@pipes/node-name.pipe';
import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SpriteNodeComponent } from '@components/sprite-node/sprite-node.component';
import type { ExploreNodeFarmOption } from '@interfaces';

@Component({
  selector: 'app-option-world-node',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-center gap-2' },
  imports: [NodeNamePipe, TPipe, SpriteNodeComponent],
  template: `
    <app-sprite-node class="zoom-row" [entry]="option().entry" />
    @if (showLevel()) {
      <div>
        <div class="type-label">{{ option().nodeName | nodeName }}</div>
        <div class="type-meta text-difficulty-{{ option().difficulty }}">
          {{ 'optionWorldNode.lv' | t: { levelLabel: option().levelLabel } }}
        </div>
        @if (option().lockedReason; as reason) {
          <div class="type-meta text-warning whitespace-normal">
            {{ reason }}
          </div>
        }
      </div>
    } @else {
      {{ option().nodeName | nodeName }}
    }
  `,
})
export class OptionWorldNodeComponent {
  public option = input.required<ExploreNodeFarmOption>();
  public showLevel = input(false);
}
