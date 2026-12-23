import {
  ApplicationRef,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ffIsPageVisible } from '@felfhenor/ui';
import { achievementsCheckLegacy } from '@helpers/achievement/achievement-check.ui';
import {
  GAMELOOP_INTERVAL_MS,
  SAVEFILE_BACKUP_PERIODIC_MS,
} from '@helpers/config';
import { electronWindowOnSaveBeforeClose } from '@helpers/engine/electron-window.ui';
import { notifyError } from '@helpers/engine/notify';
import { steamAchievementsSync } from '@helpers/engine/steam';
import { gameloop } from '@helpers/gameloop';
import { regionBuffsRefresh } from '@helpers/hero/region-buffs';
import { t } from '@helpers/i18n/i18n';
import { migrateOptionsState } from '@helpers/migrate';
import { savefileLoad } from '@helpers/savefile/savefile-load';
import {
  savefileBackupPeriodic,
  savefileLegacySync,
} from '@helpers/savefile/savefile-load.ui';
import {
  gamestate,
  hasGameStateLoaded,
  isGameStateReady,
  saveGameState,
} from '@helpers/state-game';
import { getOption } from '@helpers/state-options';
import { ContentService } from '@services/content.service';
import { LoggerService } from '@services/logger.service';
import { ModsService } from '@services/mods.service';
import { interval } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class GamestateService {
  private logger = inject(LoggerService);
  private contentService = inject(ContentService);
  private modsService = inject(ModsService);
  private applicationRef = inject(ApplicationRef);
  private destroyRef = inject(DestroyRef);

  public hasLoaded = signal<boolean>(false);

  private isLoadingSavefile = false;

  constructor() {
    effect(() => {
      if (
        !this.contentService.hasLoaded() ||
        !this.modsService.hasLoaded() ||
        this.hasLoaded() ||
        !hasGameStateLoaded() ||
        this.isLoadingSavefile
      )
        return;

      this.isLoadingSavefile = true;
      untracked(() => void this.loadSavefile());
    });

    effect(() => {
      if (!this.hasLoaded()) return;

      const state = gamestate();

      if (getOption('debugConsoleLogStateUpdates')) {
        this.logger.debug('GameState Update', state);
      }
    });
  }

  private async loadSavefile() {
    this.logger.info('GameState', 'Migrating gamestate...');

    await savefileLoad();
    void this.syncLegacy();
    migrateOptionsState();

    // The normal sync hook never runs on load, so regional buffs need re-deriving here.
    regionBuffsRefresh(gamestate().world.currentLocation.mapName);

    this.logger.info('GameState', 'Gamestate loaded.');
    this.hasLoaded.set(true);
    isGameStateReady.set(true);
  }

  // Past runs earn achievements only once backups have refilled the Legacy; neither blocks loading.
  private async syncLegacy() {
    await savefileLegacySync();
    achievementsCheckLegacy();
    steamAchievementsSync();
  }

  init() {
    this.doGameloop();
    this.saveWhenHidden();
    this.saveBeforeClose();
    this.backUpPeriodically();
  }

  private backUpPeriodically() {
    interval(SAVEFILE_BACKUP_PERIODIC_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void savefileBackupPeriodic());
  }

  // Minimizing or switching away may be the last chance to save, so don't wait for the next autosave.
  private saveWhenHidden() {
    const onVisibilityChange = () => {
      // Hidden-tab loop runs skip the repaint (see doGameloop), so catch the UI up the moment it can be seen again.
      if (ffIsPageVisible()) {
        this.applicationRef.tick();
        return;
      }

      if (isGameStateReady()) saveGameState();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    this.destroyRef.onDestroy(() =>
      document.removeEventListener('visibilitychange', onVisibilityChange),
    );
  }

  private saveBeforeClose() {
    const stop = electronWindowOnSaveBeforeClose(async () => {
      if (!isGameStateReady()) return true;

      const saved = await saveGameState();
      if (!saved) {
        notifyError(t('gamestateService.yourGameCouldNot'));
      }
      return saved;
    });
    this.destroyRef.onDestroy(() => stop?.());
  }

  private doGameloop() {
    let lastRunTime = 0;
    // gameloop() itself now no-ops on overlap, but this also stops lastRunTime from advancing mid-catch-up, so elapsed time isn't silently dropped.
    let isRunning = false;

    const applicationRef = this.applicationRef;

    // `gameloop` mutates signals from a background RxJS interval, untracked in this zoneless app - force a tick so stale UI (health bars, timers) refreshes.
    async function runLoop(numTicks: number, ranAt = Date.now()) {
      lastRunTime = ranAt;
      isRunning = true;
      try {
        await gameloop(numTicks);
      } finally {
        isRunning = false;
      }

      // Nothing can see a hidden page, so skip the full-app change detection pass; becoming visible forces one.
      if (ffIsPageVisible()) applicationRef.tick();
    }

    void runLoop(1);

    interval(GAMELOOP_INTERVAL_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (lastRunTime <= 0 || !this.hasLoaded() || isRunning) return;

        if (!ffIsPageVisible() && !getOption('runInBackground')) {
          return;
        }

        const secondsElapsed = Math.round((Date.now() - lastRunTime) / 1000);
        if (secondsElapsed === 0) return;

        // Only the whole seconds run are counted, so the rounded-off part carries over. A clock set backwards restarts from now.
        const ranAt =
          secondsElapsed < 0 ? Date.now() : lastRunTime + secondsElapsed * 1000;
        void runLoop(secondsElapsed, ranAt);
      });
  }
}
