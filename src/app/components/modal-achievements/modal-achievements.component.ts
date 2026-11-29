import { TPipe } from '@pipes/t.pipe';
import { ContentDescriptionPipe } from '@pipes/content-description.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { FFFocusRowDirective } from '@ff/focus/ff-focus-row.directive';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { FFBarProgressComponent } from '@ff/components/bar-progress/bar-progress.component';
import { FFModalComponent } from '@ff/components/modal/modal.component';
import { achievementsAll } from '@helpers/achievement/achievement';
import {
  achievementTiles,
  achievementsUnlockedCount,
} from '@helpers/achievement/achievement.ui';
import { ffModalCloseAll, ffModalIsOpen } from '@ff/modal/ff-modal-stack';
import { isSetup } from '@helpers/setup';
import type { GameId } from '@interfaces';
import { FFIconUnknownComponent } from '@ff/components/icon-unknown/icon-unknown.component';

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
    DatePipe,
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
