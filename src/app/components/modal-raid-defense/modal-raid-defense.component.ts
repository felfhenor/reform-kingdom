import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { ButtonTravelHereComponent } from '@components/button-travel-here/button-travel-here.component';
import { RowRaidCombatantsComponent } from '@components/row-raid-combatants/row-raid-combatants.component';
import { FFBlankSlateComponent, FFModalComponent } from '@felfhenor/ui';
import { raidDefenseRowViewModels } from '@helpers/town/raid/town-raid-defense.ui';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-modal-raid-defense',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    DecimalPipe,
    RowRaidCombatantsComponent,
    FFBlankSlateComponent,
    ButtonTravelHereComponent,
    FFModalComponent,
  ],
  templateUrl: './modal-raid-defense.component.html',
})
export class ModalRaidDefenseComponent {
  public rows = computed(() => raidDefenseRowViewModels());
}
