import { TPipe } from '@pipes/t.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { FFAtlasAnimationComponent } from '@ff/components/atlas-animation/atlas-animation.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import { SpriteNodeComponent } from '@components/sprite-node/sprite-node.component';
import {
  townWorkerRosterEntries,
  townWorkerStatusDisplay,
} from '@helpers/town/worker/town-worker-roster.ui';
import type {
  TownContent,
  TownWorkerRosterEntry,
  TownWorkerStatusDisplay,
} from '@interfaces';
import { FFBadgeCountComponent } from '@ff/components/badge-count/badge-count.component';

@Component({
  selector: 'app-panel-town-workers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFBadgeCountComponent,
    TPipe,
    FFBlankSlateComponent,
    FFAtlasAnimationComponent,
    FFSlotIconBlankComponent,
    SpriteNodeComponent,
  ],
  host: { class: 'card shadow-sm flex flex-col min-h-0' },
  templateUrl: './panel-town-workers.component.html',
})
export class PanelTownWorkersComponent {
  public town = input.required<TownContent>();

  public workers = computed(() => townWorkerRosterEntries(this.town().id));

  public workerStatusDisplay(
    entry: TownWorkerRosterEntry,
  ): TownWorkerStatusDisplay {
    return townWorkerStatusDisplay(this.town(), entry.status, entry.location);
  }
}
