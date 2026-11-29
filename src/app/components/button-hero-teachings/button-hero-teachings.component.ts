import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { TutorialTargetDirective } from '@directives/tutorial-target.directive';
import { heroTeachingsModalOpen } from '@helpers/engine/ui';
import type { CharacterId } from '@interfaces';

@Component({
  selector: 'app-button-hero-teachings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, FFSfxDirective, TutorialTargetDirective],
  template: `
    <button
      class="btn btn-sm btn-neutral"
      (click)="open()"
      appTutorialTarget="hero-teachings"
      ffSfx="ui-click"
      [ffSfxOffset]="0"
      [ffSfxTrigger]="['click', 'hover']"
    >
      {{ 'buttonHeroTeachings.teachings' | t }}
    </button>
  `,
})
export class ButtonHeroTeachingsComponent {
  public characterId = input.required<CharacterId>();

  public open(): void {
    heroTeachingsModalOpen(this.characterId());
  }
}
