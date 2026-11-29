import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FFBarProgressComponent } from '@ff/components/bar-progress/bar-progress.component';
import { FFTextNumberTweenComponent } from '@ff/components/text-number-tween/text-number-tween.component';
import { townReputationDisplay } from '@helpers/town/reputation/town-reputation.ui';
import type { TownId } from '@interfaces';

@Component({
  selector: 'app-bar-town-reputation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFBarProgressComponent, DecimalPipe, FFTextNumberTweenComponent],
  template: `
    @if (display(); as repDisplay) {
      <ff-bar-progress
        fillClass="text-reputation"
        [value]="repDisplay.reputation"
        [max]="repDisplay.nextThreshold ?? repDisplay.reputation"
      >
        @if (repDisplay.isMaxed) {
          {{ repDisplay.tierName }}
        } @else {
          {{ repDisplay.tierName }} [
          <ff-text-number-tween [value]="repDisplay.reputation" />
          /{{ repDisplay.nextThreshold | number }}]
        }
      </ff-bar-progress>
    }
  `,
})
export class BarTownReputationComponent {
  public townId = input.required<TownId>();

  public display = computed(() => townReputationDisplay(this.townId()));
}
