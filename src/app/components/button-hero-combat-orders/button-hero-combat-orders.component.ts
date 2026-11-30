import { FFButtonComponent, FFSpotlightTargetDirective } from '@felfhenor/ui';
import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { combatOrdersModalOpen } from '@helpers/engine/ui';
import type { CharacterId } from '@interfaces';

@Component({
  selector: 'app-button-hero-combat-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFButtonComponent, TPipe, FFSpotlightTargetDirective],
  template: `
    <button
      class="btn btn-sm btn-neutral"
      (click)="open()"
      ffSpotlightTarget="hero-combat-orders"
      ffButton="ui-click"
      [ffSoundOffset]="0"
    >
      {{ 'buttonHeroCombatOrders.combatOrders' | t }}
    </button>
  `,
})
export class ButtonHeroCombatOrdersComponent {
  public characterId = input.required<CharacterId>();

  public open(): void {
    combatOrdersModalOpen(this.characterId());
  }
}
