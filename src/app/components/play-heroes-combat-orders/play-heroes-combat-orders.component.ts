import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { PanelHeroCombatOrdersComponent } from '@components/panel-hero-combat-orders/panel-hero-combat-orders.component';
import { TabsHeroComponent } from '@components/tabs-hero/tabs-hero.component';
import {
  FFAlertComponent,
  FFBlankSlateComponent,
  FFCardPageComponent,
} from '@felfhenor/ui';
import {
  combatOrderClauseAdd,
  combatOrderClauseRemove,
  combatOrderClauseReorder,
  combatOrderClauses,
  combatOrderClauseSetEnabled,
  combatOrderClauseUpdate,
} from '@helpers/combat/combat-order.ui';
import { gamepadBindHeroCycle } from '@helpers/engine/gamepad.ui';
import {
  heroesSelectCharacter,
  heroesSelectedCharacterId,
  heroesSubviewClear,
} from '@helpers/engine/ui';
import { globalEffectSumsState, worldPartyState } from '@helpers/state-game';
import type {
  Character,
  CombatOrderAction,
  CombatOrderClause,
  CombatOrderClauseId,
  CombatOrderCondition,
} from '@interfaces';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-play-heroes-combat-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFAlertComponent,
    TPipe,
    FFBlankSlateComponent,
    FFCardPageComponent,
    ButtonKingdomBackComponent,
    TabsHeroComponent,
    PanelHeroCombatOrdersComponent,
  ],
  templateUrl: './play-heroes-combat-orders.component.html',
})
export class PlayHeroesCombatOrdersComponent {
  public readonly back = heroesSubviewClear;
  public readonly selectHero = heroesSelectCharacter;

  public isManualCombat = computed(() => globalEffectSumsState().manualCombat);
  public party = computed<Character[]>(() => worldPartyState());

  public character = computed<Character | undefined>(
    () =>
      this.party().find((c) => c.id === heroesSelectedCharacterId()) ??
      this.party()[0],
  );

  public clauses = computed<CombatOrderClause[]>(() => {
    const character = this.character();
    return character ? combatOrderClauses(character.id, character.jobId) : [];
  });

  constructor() {
    gamepadBindHeroCycle(() => this.character()?.id, heroesSelectCharacter);
  }

  public add(
    character: Character,
    event: { condition: CombatOrderCondition; action: CombatOrderAction },
  ): void {
    combatOrderClauseAdd(
      character.id,
      character.jobId,
      event.condition,
      event.action,
    );
  }

  public update(
    character: Character,
    event: {
      clauseId: CombatOrderClauseId;
      condition: CombatOrderCondition;
      action: CombatOrderAction;
    },
  ): void {
    combatOrderClauseUpdate(
      character.id,
      character.jobId,
      event.clauseId,
      event.condition,
      event.action,
    );
  }

  public remove(character: Character, clauseId: CombatOrderClauseId): void {
    combatOrderClauseRemove(character.id, character.jobId, clauseId);
  }

  public reorder(
    character: Character,
    event: { fromIndex: number; toIndex: number },
  ): void {
    combatOrderClauseReorder(
      character.id,
      character.jobId,
      event.fromIndex,
      event.toIndex,
    );
  }

  public toggleEnabled(
    character: Character,
    event: { clauseId: CombatOrderClauseId; enabled: boolean },
  ): void {
    combatOrderClauseSetEnabled(
      character.id,
      character.jobId,
      event.clauseId,
      event.enabled,
    );
  }
}
