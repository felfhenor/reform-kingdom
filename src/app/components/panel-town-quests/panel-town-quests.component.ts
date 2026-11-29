import { TPipe } from '@pipes/t.pipe';
import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { SlotCommissionComponent } from '@components/slot-commission/slot-commission.component';
import {
  townCommissionFulfill,
  townCommissionRowViewModels,
} from '@helpers/town/town-commission-fulfill.ui';
import type { TownCommissionRowViewModel, WorldNodeEntry } from '@interfaces';

@Component({
  selector: 'app-panel-town-quests',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, FFBlankSlateComponent, DecimalPipe, SlotCommissionComponent],
  host: { class: 'card shadow-sm flex flex-col min-h-0' },
  templateUrl: './panel-town-quests.component.html',
})
export class PanelTownQuestsComponent {
  public entry = input.required<WorldNodeEntry>();

  public commissions = computed<TownCommissionRowViewModel[]>(() =>
    townCommissionRowViewModels(this.entry()),
  );

  public fulfillCommission(row: TownCommissionRowViewModel): Promise<boolean> {
    return townCommissionFulfill(row.townId, row.slotId);
  }
}
