import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FFButtonComponent, FFSpotlightTargetDirective } from '@felfhenor/ui';
import { combatOrdersPageOpen } from '@helpers/engine/ui';
import type { CharacterId } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';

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
    combatOrdersPageOpen(this.characterId());
  }
}
