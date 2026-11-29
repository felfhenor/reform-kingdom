import { FFButtonComponent } from '@ff/components/button/button.component';
import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import { durationText } from '@helpers/engine/timer.ui';
import { FFSelectDirective } from '@ff/controls/ff-select.directive';
import { DatePipe, DecimalPipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonRunEndComponent } from '@components/button-run-end/button-run-end.component';
import { ButtonSavefileExportComponent } from '@components/button-savefile-export/button-savefile-export.component';
import { ButtonSavefileImportComponent } from '@components/button-savefile-import/button-savefile-import.component';
import { ButtonSavefileImportDemoComponent } from '@components/button-savefile-import-demo/button-savefile-import-demo.component';
import { OptionsBaseComponent } from '@components/panel-options/option-base-page.component';
import { AnalyticsClickDirective } from '@directives/analytics-click.directive';
import {
  SAVEFILE_BACKUP_MAX,
  SAVEFILE_BACKUP_PERIODIC_MAX,
  SAVEFILE_BACKUP_PERIODIC_MS,
} from '@helpers/config';
import { isInElectron } from '@helpers/engine/electron';
import { electronLogOpenFolder } from '@helpers/engine/electron-log.ui';
import { notifyError } from '@helpers/engine/notify';
import { timerTicksElapsed } from '@helpers/engine/timer';
import { closeAllMenus } from '@helpers/engine/ui';
import { gameReset } from '@helpers/game-init';
import { savefileBackupsRead } from '@helpers/savefile/savefile-backup-storage';
import {
  savefileDiskExportWithLogs,
  savefileDiskOpenFolder,
} from '@helpers/savefile/savefile-disk.ui';
import {
  savefileFailureMessage,
  savefileLoadStatus,
} from '@helpers/savefile/savefile-load';
import {
  savefileBackupsResetUnreadable,
  savefileDemoImportable,
  savefileExportDownload,
  savefileRecover,
  savefileRestoreBackup,
} from '@helpers/savefile/savefile-load.ui';
import { isSetup } from '@helpers/setup';
import { gamestate } from '@helpers/state-game';
import { setOption } from '@helpers/state-options';
import type { SavefileBackup, SavefileBackupReason } from '@interfaces';
import { NgSelectComponent } from '@ng-select/ng-select';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';
import { FFCardSectionComponent } from '@ff/components/card-section/card-section.component';
import { FFAlertComponent } from '@ff/components/alert/alert.component';

type AutosaveIntervalChoice = { label: string; value: number };

@Component({
  selector: 'app-panel-options-savefile',
  imports: [
    FFButtonComponent,
    FFAlertComponent,
    FFCardSectionComponent,
    TPipe,
    FFSelectDirective,
    SweetAlert2Module,
    DatePipe,
    DecimalPipe,
    ButtonRunEndComponent,
    ButtonSavefileExportComponent,
    ButtonSavefileImportComponent,
    ButtonSavefileImportDemoComponent,
    AnalyticsClickDirective,
    FormsModule,
    NgSelectComponent,
  ],
  templateUrl: './panel-options-savefile.component.html',
  styleUrl: './panel-options-savefile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelOptionsSavefileComponent
  extends OptionsBaseComponent
  implements OnInit
{
  private router = inject(Router);

  private restoreSwal = viewChild<SwalComponent>('restoreSwal');
  private resetBackupsSwal = viewChild<SwalComponent>('resetBackupsSwal');

  public readonly maxBackups = SAVEFILE_BACKUP_MAX;
  public readonly maxPeriodicBackups = SAVEFILE_BACKUP_PERIODIC_MAX;
  public readonly periodicBackupMinutes = SAVEFILE_BACKUP_PERIODIC_MS / 60_000;

  // Values are game ticks, which are seconds at normal speed.
  public readonly autosaveIntervalChoices: AutosaveIntervalChoice[] = [
    { label: '5 seconds', value: 5 },
    { label: '15 seconds', value: 15 },
    { label: '30 seconds', value: 30 },
    { label: '1 minute', value: 60 },
    { label: '5 minutes', value: 300 },
  ];

  public autosaveInterval = signal<number>(this.getOption('autosaveInterval'));
  public readonly writesToDisk = isInElectron();
  public demoSaveFound = signal(false);

  public backups = signal<SavefileBackup[]>([]);
  public hasLoadedBackups = signal(false);
  public backupsReadFailed = signal(false);
  public isBusy = signal(false);
  private pendingRestore = signal<SavefileBackup | undefined>(undefined);

  public readonly reasonLabels: Record<SavefileBackupReason, string> = {
    load: t('panelOptionsSavefile.beforeLoading'),
    import: t('panelOptionsSavefile.beforeImporting'),
    restore: t('panelOptionsSavefile.beforeRestoring'),
    periodic: t('panelOptionsSavefile.duringPlay'),
    mods: t('panelOptionsSavefile.beforeModChanges'),
  };

  public loadFailure = computed(() => {
    const status = savefileLoadStatus();
    return status.state === 'failed' ? status : undefined;
  });

  public loadFailureMessage = computed(() => {
    const failure = this.loadFailure();
    return failure ? savefileFailureMessage(failure.reason) : '';
  });

  public isSetup = computed(() => isSetup());
  public startedAt = computed(() => gamestate().meta.createdAt);
  public elapsedDurationText = computed(() =>
    this.durationText(timerTicksElapsed()),
  );

  ngOnInit() {
    void this.refreshBackups();
    void savefileDemoImportable().then((found) =>
      this.demoSaveFound.set(found),
    );
  }

  public durationText(ticks: number): string {
    return durationText(ticks);
  }

  private async refreshBackups() {
    const { backups, unreadableSources } = await savefileBackupsRead();
    this.backups.set(backups);
    this.backupsReadFailed.set(unreadableSources.length > 0);
    this.hasLoadedBackups.set(true);
  }

  private async runAction(action: () => Promise<boolean>) {
    if (this.isBusy()) return;

    this.isBusy.set(true);
    try {
      const succeeded = await action();
      await this.refreshBackups();
      if (!succeeded) return;

      closeAllMenus();
      await this.router.navigate(['/game']);
    } finally {
      this.isBusy.set(false);
    }
  }

  confirmRestore(backup: SavefileBackup) {
    this.pendingRestore.set(backup);
    void this.restoreSwal()?.fire();
  }

  async restorePendingBackup() {
    const backup = this.pendingRestore();
    if (!backup) return;

    this.pendingRestore.set(undefined);
    await this.runAction(() => savefileRestoreBackup(backup));
  }

  async recoverSavefile() {
    await this.runAction(() => savefileRecover());
  }

  confirmResetBackups() {
    void this.resetBackupsSwal()?.fire();
  }

  async resetUnreadableBackups() {
    if (this.isBusy()) return;

    this.isBusy.set(true);
    try {
      await savefileBackupsResetUnreadable();
      await this.refreshBackups();
    } finally {
      this.isBusy.set(false);
    }
  }

  async openLogsFolder() {
    if (await electronLogOpenFolder()) return;
    notifyError(t('panelOptionsSavefile.couldNotOpenThe'));
  }

  async openSavefileFolder() {
    if (await savefileDiskOpenFolder()) return;
    notifyError(t('panelOptionsSavefile.couldNotOpenThe2'));
  }

  async exportSaveAndLogs() {
    if (this.isBusy()) return;

    this.isBusy.set(true);
    try {
      if (await savefileDiskExportWithLogs()) return;
      notifyError(t('panelOptionsSavefile.couldNotExportYour'));
    } finally {
      this.isBusy.set(false);
    }
  }

  reloadGame() {
    window.location.reload();
  }

  exportUnloadableSavefile() {
    const data = this.loadFailure()?.data;
    if (data === undefined) return;

    savefileExportDownload(data, `unloadable-${Date.now()}.rek`);
  }

  async deleteSavefile() {
    await this.router.navigate(['/']);

    gameReset();

    setOption('gameloopPaused', false);
    closeAllMenus();
  }
}
