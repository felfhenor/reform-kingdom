import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import {
  FFAllowFocusDirective,
  FFBarProgressComponent,
  FFTextNumberTweenComponent,
  TippyDirective,
} from '@felfhenor/ui';
import {
  townReputationDisplay,
  townReputationPerks,
} from '@helpers/town/reputation/town-reputation.ui';
import type { TownId } from '@interfaces';

@Component({
  selector: 'app-bar-town-reputation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFAllowFocusDirective,
    FFBarProgressComponent,
    DecimalPipe,
    FFTextNumberTweenComponent,
    TippyDirective,
  ],
  template: `
    @if (display(); as repDisplay) {
      <ng-template #perksTooltip>
        <div class="p-2 max-w-[400px]">
          <div class="type-entity-name mb-2">{{ repDisplay.tierName }}</div>
          <ul>
            @for (perk of perks(); track perk) {
              <li>{{ perk }}</li>
            }
          </ul>
        </div>
      </ng-template>

      <ff-bar-progress
        [tp]="perksTooltip"
        [tpIsEnabled]="perks().length > 0"
        [ffAllowFocus]="perks().length > 0"
        color="text-reputation"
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
  public perks = computed(() => townReputationPerks(this.townId()));
}
