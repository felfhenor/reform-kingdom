import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FFButtonComponent, FFSpotlightTargetDirective } from '@felfhenor/ui';
import { heroTeachingsModalOpen } from '@helpers/engine/ui';
import type { CharacterId } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-button-hero-teachings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFButtonComponent, TPipe, FFSpotlightTargetDirective],
  template: `
    <button
      class="btn btn-sm btn-neutral"
      (click)="open()"
      ffSpotlightTarget="hero-teachings"
      ffButton="ui-click"
      [ffSoundOffset]="0"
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
