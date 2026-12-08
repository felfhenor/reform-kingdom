import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { SlotCommissionComponent } from '@components/slot-commission/slot-commission.component';
import { FFBadgeCountComponent, FFBlankSlateComponent } from '@felfhenor/ui';
import {
  townCommissionFulfill,
  townCommissionRowViewModels,
} from '@helpers/town/town-commission-fulfill.ui';
import type {
  ResolvedDrop,
  TownCommissionRowViewModel,
  WorldNodeEntry,
} from '@interfaces';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-panel-town-quests',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFBadgeCountComponent,
    TPipe,
    FFBlankSlateComponent,
    SlotCommissionComponent,
  ],
  host: { class: 'card shadow-sm flex flex-col min-h-0' },
  templateUrl: './panel-town-quests.component.html',
})
export class PanelTownQuestsComponent {
  public entry = input.required<WorldNodeEntry>();

  public commissions = computed<TownCommissionRowViewModel[]>(() =>
    townCommissionRowViewModels(this.entry()),
  );

  public fulfillCommission(
    row: TownCommissionRowViewModel,
  ): Promise<ResolvedDrop[] | undefined> {
    return townCommissionFulfill(row.townId, row.slotId);
  }
}
