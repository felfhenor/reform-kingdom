import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ModalAchievementsComponent } from '@components/modal-achievements/modal-achievements.component';
import { AnalyticsClickDirective } from '@directives/analytics-click.directive';
import { ModalOpenDirective } from '@directives/modal-open.directive';
import { SFXDirective } from '@directives/sfx.directive';
import { FFTeleportToDirective } from '@ff/portal/ff-teleport-to.directive';

@Component({
  selector: 'app-button-achievements',
  host: { class: 'w-full' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    AnalyticsClickDirective,
    ModalAchievementsComponent,
    ModalOpenDirective,
    SFXDirective,
    FFTeleportToDirective,
  ],
  template: `
    <button
      class="btn btn-neutral btn-block"
      appModalOpen="achievements"
      appAnalyticsClick="Meta:Achievements"
      appSfx="ui-click"
      [sfxTrigger]="['hover', 'click']"
    >
      {{ 'buttonAchievements.achievements' | t }}
    </button>

    <div *ffTeleportTo="'menu-achievements'">
      <app-modal-achievements />
    </div>
  `,
})
export class ButtonAchievementsComponent {}
