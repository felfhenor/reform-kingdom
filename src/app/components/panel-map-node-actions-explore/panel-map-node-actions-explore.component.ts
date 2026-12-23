import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { FFButtonComponent } from '@felfhenor/ui';
import { worldNodeReExploreBlockedReason } from '@helpers/world-node/world-node-encounter.ui';
import type { WorldNodeEntry } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-panel-map-node-actions-explore',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, FFButtonComponent],
  templateUrl: './panel-map-node-actions-explore.component.html',
  styleUrl: './panel-map-node-actions-explore.component.scss',
})
export class PanelMapNodeActionsExploreComponent {
  public entry = input.required<WorldNodeEntry>();

  public reExplore = output<void>();

  public blockedReason = computed(() =>
    worldNodeReExploreBlockedReason(this.entry()),
  );
}
