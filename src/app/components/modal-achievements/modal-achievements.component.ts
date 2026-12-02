import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  FFAtlasImageComponent,
  FFBarProgressComponent,
  FFButtonComponent,
  FFFocusRowDirective,
  FFIconUnknownComponent,
  ffModalCloseAll,
  FFModalComponent,
  ffModalIsOpen,
} from '@felfhenor/ui';
import { achievementsAll } from '@helpers/achievement/achievement';
import {
  achievementsUnlockedCount,
  achievementTiles,
} from '@helpers/achievement/achievement.ui';
import { isSetup } from '@helpers/setup';
import type { GameId } from '@interfaces';
import { ContentDescriptionPipe } from '@pipes/content-description.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { I18nDatePipe } from '@pipes/i18n-date.pipe';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-modal-achievements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFIconUnknownComponent,
    TPipe,
    ContentDescriptionPipe,
    ContentNamePipe,
    FFFocusRowDirective,
    FFButtonComponent,
    FFAtlasImageComponent,
    FFBarProgressComponent,
    I18nDatePipe,
    DecimalPipe,
    FFModalComponent,
  ],
  templateUrl: './modal-achievements.component.html',
})
export class ModalAchievementsComponent {
  private router = inject(Router);

  // The modal stays mounted inside the pause menu, so live progress is only read while it's open.
  private isOpen = computed(() => ffModalIsOpen('achievements'));

  public tiles = computed(() =>
    this.isOpen() ? achievementTiles(isSetup()) : [],
  );
  public unlocked = computed(() =>
    this.isOpen() ? achievementsUnlockedCount() : 0,
  );
  public total = computed(() => achievementsAll().length);

  // Leaving mid-game would skip the pause menu's save-and-confirm, so runs only open from outside the game.
  public canViewRuns = computed(
    () => this.isOpen() && !this.router.url.startsWith('/game'),
  );

  public openRun(runId: GameId): void {
    ffModalCloseAll();
    void this.router.navigate(['/summary', runId]);
  }
}
