import { TPipe } from '@pipes/t.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import {
  FFAtlasAnimationComponent,
  FFBadgeCountComponent,
  FFBlankSlateComponent,
  FFSlotIconBlankComponent,
} from '@felfhenor/ui';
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
