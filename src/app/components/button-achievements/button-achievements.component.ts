import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ModalAchievementsComponent } from '@components/modal-achievements/modal-achievements.component';
import { AnalyticsClickDirective } from '@directives/analytics-click.directive';
import { FFModalOpenDirective } from '@ff/modal/ff-modal-open.directive';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { FFTeleportToDirective } from '@ff/portal/ff-teleport-to.directive';

@Component({
  selector: 'app-button-achievements',
  host: { class: 'w-full' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    AnalyticsClickDirective,
    ModalAchievementsComponent,
    FFModalOpenDirective,
    FFSfxDirective,
    FFTeleportToDirective,
  ],
  template: `
    <button
      class="btn btn-neutral btn-block"
      ffModalOpen="achievements"
      appAnalyticsClick="Meta:Achievements"
      ffSfx="ui-click"
      [ffSfxTrigger]="['hover', 'click']"
    >
      {{ 'buttonAchievements.achievements' | t }}
    </button>

    <div *ffTeleportTo="'menu-achievements'">
      <app-modal-achievements />
    </div>
  `,
})
export class ButtonAchievementsComponent {}
