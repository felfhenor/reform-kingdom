import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ModalAchievementsComponent } from '@components/modal-achievements/modal-achievements.component';
import { AnalyticsClickDirective } from '@directives/analytics-click.directive';
import {
  FFButtonComponent,
  FFModalOpenDirective,
  FFTeleportToDirective,
} from '@felfhenor/ui';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-button-achievements',
  host: { class: 'w-full' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    TPipe,
    AnalyticsClickDirective,
    ModalAchievementsComponent,
    FFModalOpenDirective,
    FFTeleportToDirective,
  ],
  template: `
    <button
      class="btn btn-neutral btn-block"
      ffModalOpen="achievements"
      appAnalyticsClick="Meta:Achievements"
      ffButton="ui-click"
    >
      {{ 'buttonAchievements.achievements' | t }}
    </button>

    <div *ffTeleportTo="'menu-achievements'">
      <app-modal-achievements />
    </div>
  `,
})
export class ButtonAchievementsComponent {}
