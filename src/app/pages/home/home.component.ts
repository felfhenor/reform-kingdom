import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { ButtonSavefileImportDemoComponent } from '@components/button-savefile-import-demo/button-savefile-import-demo.component';
import { ButtonWishlistComponent } from '@components/button-wishlist/button-wishlist.component';
import { isDemoBuild } from '@helpers/demo/demo';
import type { OnInit } from '@angular/core';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonConnectComponent } from '@components/button-connect/button-connect.component';
import { ButtonQuitComponent } from '@components/button-quit/button-quit.component';
import { ButtonAchievementsComponent } from '@components/button-achievements/button-achievements.component';
import { ButtonSettingsComponent } from '@components/button-settings/button-settings.component';
import { ButtonUpdateComponent } from '@components/button-update/button-update.component';
import { PanelDebugButtonsComponent } from '@components/panel-debug-buttons/panel-debug-buttons.component';
import { AnalyticsClickDirective } from '@directives/analytics-click.directive';
import { FFFadeInDirective } from '@ff/motion/ff-fade-in.directive';
import { FFTeleportOutletDirective } from '@ff/portal/ff-teleport-outlet.directive';
import { discordSetStatus } from '@helpers/engine/discord';
import { ffModalOpen } from '@ff/modal/ff-modal-stack';
import { gameReset } from '@helpers/game-init';
import { legacy } from '@helpers/legacy/legacy';
import { legacyHasUnfinishedBackup } from '@helpers/legacy/legacy.ui';
import { savefileBackupsRead } from '@helpers/savefile/savefile-backup-storage';
import { savefileDemoImportable } from '@helpers/savefile/savefile-load.ui';
import {
  savefileFailureMessage,
  savefileLoadStatus,
} from '@helpers/savefile/savefile-load';
import { isSetup } from '@helpers/setup';
import { getOption, setOption } from '@helpers/state-options';
import { MetaService } from '@services/meta.service';
import type { SavefileBackup } from '@interfaces';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';
import { FFAlertComponent } from '@ff/components/alert/alert.component';

@Component({
  selector: 'app-home',
  imports: [
    FFButtonComponent,
    FFAlertComponent,
    TPipe,
    SweetAlert2Module,
    ButtonWishlistComponent,
    ButtonSavefileImportDemoComponent,
    ButtonConnectComponent,
    AnalyticsClickDirective,
    ButtonUpdateComponent,
    ButtonQuitComponent,
    FFTeleportOutletDirective,
    ButtonAchievementsComponent,
    ButtonSettingsComponent,
    PanelDebugButtonsComponent,
  ],
  providers: [],
  hostDirectives: [FFFadeInDirective],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements OnInit {
  public meta = inject(MetaService);
  private router = inject(Router);

  public resetGameSwal = viewChild<SwalComponent>('newGameSwal');
  public replaceUnloadableSwal = viewChild<SwalComponent>(
    'replaceUnloadableSwal',
  );

  public readonly isDemo = isDemoBuild();

  private backups = signal<SavefileBackup[]>([]);

  private demoSaveFound = signal(false);

  public hasStartedGame = computed(() => isSetup());
  public hasLegacyRuns = computed(() => legacy().runs.length > 0);

  public analyticsEnabled = computed(() => getOption('analyticsEnabled'));

  public savefileFailureText = computed(() => {
    const status = savefileLoadStatus();
    return status.state === 'failed'
      ? savefileFailureMessage(status.reason)
      : '';
  });

  public savefileModProblems = computed(() => {
    const status = savefileLoadStatus();
    return status.state === 'failed' && status.reason === 'mods'
      ? status.details
      : [];
  });
  // Reactive so a Legacy refilled from backups at startup clears the warning.
  private hasUnfinishedBackup = computed(() =>
    legacyHasUnfinishedBackup(this.backups()),
  );

  // A missing save with backups around is exactly what a silently lost save looks like.
  public showBackupsAvailable = computed(
    () =>
      this.hasUnfinishedBackup() &&
      !this.hasStartedGame() &&
      !this.savefileFailureText(),
  );
  public showDemoImport = computed(
    () =>
      this.demoSaveFound() &&
      !this.hasStartedGame() &&
      !this.savefileFailureText() &&
      !getOption('demoImportDismissed'),
  );

  ngOnInit() {
    void savefileBackupsRead().then(({ backups }) => this.backups.set(backups));
    void savefileDemoImportable().then((found) =>
      this.demoSaveFound.set(found),
    );

    discordSetStatus({ activity: { kind: 'MainMenu' } });
  }

  dismissDemoImport(): void {
    setOption('demoImportDismissed', true);
  }

  openSavefileSettings(): void {
    setOption('optionsTab', 'Savefile');
    ffModalOpen('settings');
  }

  openAnalyticsSettings(): void {
    setOption('optionsTab', 'Misc');
    ffModalOpen('settings');
  }

  async newGame() {
    if (this.savefileFailureText()) {
      const res = await this.replaceUnloadableSwal()?.fire();
      if (!res?.isConfirmed) return;

      gameReset();
      this.router.navigate(['/setup']);
      return;
    }

    if (isSetup()) {
      const res = await this.resetGameSwal()?.fire();
      if (!res) return;

      if (res.isConfirmed) {
        gameReset();
        this.router.navigate(['/setup']);
      }
      return;
    }

    // Starting a game without answering the consent prompt counts as declining it.
    setOption('analyticsOptInDismissed', true);
    this.router.navigate(['/setup']);
  }

  resumeGame() {
    this.router.navigate(['/game']);
  }

  openLegacy() {
    this.router.navigate(['/legacy']);
  }

  openMods() {
    this.router.navigate(['/mods']);
  }
}
