import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FFAllowFocusDirective, TippyDirective } from '@felfhenor/ui';
import { museumCollectibleSourceLabel } from '@helpers/kingdom/museum.ui';
import { worldNodeGateProgress } from '@helpers/world-node/world-node-gate';
import { worldNodeGateMissingCollectibleEntries } from '@helpers/world-node/world-node-gate.ui';
import { worldNodeGateLostCollectibleIds } from '@helpers/world-node/world-node-gate-blocked';
import type { WorldNodeEntry } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';
import { sortBy } from 'es-toolkit/compat';

// Keeps the tooltip from growing taller than the screen on a gate with dozens of requirements.
const MAX_TOOLTIP_ROWS = 5;

@Component({
  selector: 'app-panel-map-node-badges-gate',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFAllowFocusDirective, TPipe, DecimalPipe, TippyDirective],
  templateUrl: './panel-map-node-badges-gate.component.html',
  styleUrl: './panel-map-node-badges-gate.component.scss',
})
export class PanelMapNodeBadgesGateComponent {
  public entry = input.required<WorldNodeEntry>();

  public progress = computed(() => worldNodeGateProgress(this.entry()));

  private missingEntries = computed(() =>
    worldNodeGateMissingCollectibleEntries(this.entry()),
  );

  private lostIds = computed(() =>
    worldNodeGateLostCollectibleIds(this.entry()),
  );

  public isBlocked = computed(() => this.lostIds().length > 0);

  // Lost rows sort first so the row cap never hides them.
  public rows = computed(() => {
    const lostIds = this.lostIds();
    const rows = this.missingEntries().map((entry) => ({
      entry,
      lost: lostIds.includes(entry.collectible.id),
      sourceLabel: museumCollectibleSourceLabel(entry),
    }));
    return sortBy(rows, [(row) => !row.lost]).slice(0, MAX_TOOLTIP_ROWS);
  });

  public hiddenCount = computed(
    () => this.missingEntries().length - this.rows().length,
  );
}
