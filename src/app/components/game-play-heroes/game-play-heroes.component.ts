import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import {
  FFBlankSlateComponent,
  FFButtonComponent,
  FFCardPageComponent,
  FFFocusSkipDirective,
  FFPageBlankComponent,
} from '@felfhenor/ui';
import { PanelHeroEquipmentComponent } from '@components/panel-hero-equipment/panel-hero-equipment.component';
import { PlayHeroesCombatOrdersComponent } from '@components/play-heroes-combat-orders/play-heroes-combat-orders.component';
import { PlayHeroesRegaliaComponent } from '@components/play-heroes-regalia/play-heroes-regalia.component';
import { PlayHeroesSkillTreeComponent } from '@components/play-heroes-skill-tree/play-heroes-skill-tree.component';
import { TabsHeroComponent } from '@components/tabs-hero/tabs-hero.component';
import { gamepadBindHeroCycle } from '@helpers/engine/gamepad.ui';
import {
  heroesSelectCharacter,
  heroesSelectedCharacterId,
  heroesSubview,
} from '@helpers/engine/ui';
import { optimizeCharacterEquipment } from '@helpers/hero/character-equipment';
import { canModifyEquipment } from '@helpers/item/equipment';
import { worldPartyState } from '@helpers/state-game';
import type { CharacterId } from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';

@Component({
  selector: 'app-game-play-heroes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    FFCardPageComponent,
    FFBlankSlateComponent,
    PanelHeroEquipmentComponent,
    FFPageBlankComponent,
    PlayHeroesRegaliaComponent,
    PlayHeroesSkillTreeComponent,
    PlayHeroesCombatOrdersComponent,
    TabsHeroComponent,
    TippyDirective,
    FFFocusSkipDirective,
    FFButtonComponent,
  ],
  templateUrl: './game-play-heroes.component.html',
})
export class GamePlayHeroesComponent {
  public activeSubview = computed(() => heroesSubview());

  public party = computed(() => worldPartyState());

  public selectedCharacter = computed(
    () =>
      this.party().find(
        (character) => character.id === heroesSelectedCharacterId(),
      ) ?? this.party()[0],
  );

  public selectedCharacterId = computed(() => this.selectedCharacter()?.id);

  public equipmentModifiable = computed(() => canModifyEquipment());

  constructor() {
    gamepadBindHeroCycle(
      () => this.selectedCharacterId(),
      (id) => this.selectCharacter(id),
    );
  }

  public selectCharacter(characterId: CharacterId): void {
    heroesSelectCharacter(characterId);
  }

  optimizeAll() {
    worldPartyState().forEach((p) => {
      void optimizeCharacterEquipment(p.id);
    });
  }
}
