import { TPipe } from '@pipes/t.pipe';
import { FFFocusMemoryDirective } from '@ff/focus/ff-focus-memory.directive';
import { Component, computed } from '@angular/core';
import { RouterModule } from '@angular/router';

import { GamePlayDecreeComponent } from '@components/game-play-decree/game-play-decree.component';
import { GamePlayHeroesComponent } from '@components/game-play-heroes/game-play-heroes.component';
import { GamePlayKingdomComponent } from '@components/game-play-kingdom/game-play-kingdom.component';
import { GamePlayTownComponent } from '@components/game-play-town/game-play-town.component';
import { GamePlayWorldComponent } from '@components/game-play-world/game-play-world.component';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFPageBlankComponent } from '@ff/components/page-blank/page-blank.component';
import { OptionsBaseComponent } from '@components/panel-options/option-base-page.component';
import { PlayAdventureLogComponent } from '@components/play-adventurelog/play-adventurelog.component';
import { FFTeleportOutletDirective } from '@ff/portal/ff-teleport-outlet.directive';
import { gamePlayView } from '@helpers/engine/ui';
import { getOption } from '@helpers/state-options';

@Component({
  selector: 'app-game-play',
  imports: [
    TPipe,
    RouterModule,
    FFTeleportOutletDirective,
    GamePlayWorldComponent,
    GamePlayKingdomComponent,
    GamePlayHeroesComponent,
    PlayAdventureLogComponent,
    GamePlayDecreeComponent,
    GamePlayTownComponent,
    FFIconComponent,
    FFPageBlankComponent,
    FFFocusMemoryDirective,
  ],
  templateUrl: './game-play.component.html',
  styleUrl: './game-play.component.scss',
})
export class GamePlayComponent extends OptionsBaseComponent {
  public isPaused = computed(() => getOption('gameloopPaused'));
  public activeGamePlayView = computed(() => gamePlayView());
}
