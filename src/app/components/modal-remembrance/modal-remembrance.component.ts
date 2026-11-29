import { TPipe } from '@pipes/t.pipe';
import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { FFBarProgressComponent } from '@ff/components/bar-progress/bar-progress.component';
import { FFModalComponent } from '@ff/components/modal/modal.component';
import { isFelDefeated } from '@helpers/lore/outro';
import {
  remembranceOverall,
  remembranceRows,
} from '@helpers/remembrance/remembrance.ui';

@Component({
  selector: 'app-modal-remembrance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, FFBarProgressComponent, DecimalPipe, FFModalComponent],
  templateUrl: './modal-remembrance.component.html',
})
export class ModalRemembranceComponent {
  public isUnlocked = computed(() => isFelDefeated());
  public rows = computed(() => remembranceRows());
  public overall = computed(() => remembranceOverall(this.rows()));
}
