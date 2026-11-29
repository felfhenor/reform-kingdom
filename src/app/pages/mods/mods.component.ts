import { FFTabDirective } from '@ff/controls/ff-tab.directive';
import { FFTabsDirective } from '@ff/controls/ff-tabs.directive';
import { t } from '@helpers/i18n/i18n';
import type { CdkDragDrop } from '@angular/cdk/drag-drop';
import { DragDropModule } from '@angular/cdk/drag-drop';
import {
  type AnimationCallbackEvent,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { PanelModsTranslationCheckComponent } from '@components/panel-mods-translation-check/panel-mods-translation-check.component';
import { i18nCoverageCheckZip } from '@helpers/i18n/i18n-coverage.ui';
import { AnimationService } from '@services/animation.service';
import { Router } from '@angular/router';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { FFButtonExternalLinkComponent } from '@ff/components/button-external-link/button-external-link.component';
import { FFButtonMenuComponent } from '@ff/components/button-menu/button-menu.component';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { IconModLogoComponent } from '@components/icon-mod-logo/icon-mod-logo.component';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { PanelModsModioComponent } from '@components/panel-mods-modio/panel-mods-modio.component';
import { FFFadeInDirective } from '@ff/motion/ff-fade-in.directive';
import { FFListReflowDragDirective } from '@ff/motion/ff-list-reflow-drag.directive';
import { FFListReflowDirective } from '@ff/motion/ff-list-reflow.directive';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { FFInputPromptComponent } from '@ff/components/input-prompt/input-prompt.component';
import { FFPadActionDirective } from '@ff/controls/ff-pad-action.directive';
import { FFReorderItemDirective } from '@ff/controls/ff-reorder-item.directive';
import { FFReorderListDirective } from '@ff/controls/ff-reorder-list.directive';
import { FFFocusRowDirective } from '@ff/focus/ff-focus-row.directive';
import { FFTriggerTabsDirective } from '@ff/focus/ff-trigger-tabs.directive';
import { FF_GAMEPAD_PRIORITY } from '@ff/input/ff-gamepad-priority';
import { notifyError, notifySuccess } from '@helpers/engine/notify';
import { uiScaleCurrent } from '@helpers/engine/ui-scale.ui';
import {
  modsDiskAvailable,
  modsDiskOpenFolder,
} from '@helpers/mod/mod-disk.ui';
import {
  modsAddToRun,
  modsImportZip,
  modsRemoveStored,
  modsReorderEnabled,
  modsSetEnabled,
} from '@helpers/mod/mod-install.ui';
import {
  modGameVersionMismatch,
  modsInstalled,
} from '@helpers/mod/mod-registry';
import { isDemoBuild } from '@helpers/demo/demo';
import { localVersion } from '@helpers/engine/version';
import { languageChoice } from '@helpers/i18n/i18n-language';
import { languageChoose, languageReload } from '@helpers/mod/mod-language.ui';
import {
  MODIO_GAME_URL,
  modioIsConfigured,
  modioUnsubscribe,
} from '@helpers/mod/modio.ui';
import { savefileLoadStatus } from '@helpers/savefile/savefile-load';
import { isSetup } from '@helpers/setup';
import { metaState } from '@helpers/state-game';
import { getOption } from '@helpers/state-options';
import type {
  I18nCoverageReport,
  ModInstalled,
  ModSource,
  ModsTab,
} from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { TPipe } from '@pipes/t.pipe';
import { ModsService } from '@services/mods.service';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';
import { sortBy } from 'es-toolkit/compat';
import { FFAlertComponent } from '@ff/components/alert/alert.component';

@Component({
  selector: 'app-mods',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFTabsDirective,
    FFTabDirective,
    FFAlertComponent,
    FFBlankSlateComponent,
    FFButtonExternalLinkComponent,
    ButtonKingdomBackComponent,
    FFButtonMenuComponent,
    FFButtonComponent,
    FFFocusRowDirective,
    FFPadActionDirective,
    FFTriggerTabsDirective,
    FFReorderItemDirective,
    FFReorderListDirective,
    FFInputPromptComponent,
    FFIconComponent,
    FFListReflowDragDirective,
    DragDropModule,
    IconModLogoComponent,
    FFListReflowDirective,
    PanelModsModioComponent,
    PanelModsTranslationCheckComponent,
    SweetAlert2Module,
    TippyDirective,
    TPipe,
  ],
  hostDirectives: [FFFadeInDirective],
  host: { class: 'block' },
  templateUrl: './mods.component.html',
})
export class ModsComponent {
  private router = inject(Router);
  public modsService = inject(ModsService);
  private anim = inject(AnimationService);

  public addToRunSwal = viewChild<SwalComponent>('addToRunSwal');
  public removeSwal = viewChild<SwalComponent>('removeSwal');

  public readonly hasModsFolder = modsDiskAvailable();
  public isBusy = signal(false);
  public translationReport = signal<I18nCoverageReport | undefined>(undefined);
  public readonly reorderPriority = FF_GAMEPAD_PRIORITY.popover;
  public uiScale = uiScaleCurrent;

  public activeTab = signal<ModsTab>('installed');
  public readonly tabs: { id: ModsTab; name: string }[] = [
    { id: 'installed', name: t('mods.installed') },
    { id: 'modio', name: 'mod.io' },
  ];

  public readonly hasModio = modioIsConfigured();
  public readonly modioGameUrl = MODIO_GAME_URL;
  public readonly isDemo = isDemoBuild();

  public readonly sourceLabels: Record<ModSource, string> = {
    local: t('mods.imported'),
    folder: t('mods.modsFolder'),
    modio: 'mod.io',
  };

  public missingMods = computed(() => {
    const status = savefileLoadStatus();
    return status.state === 'failed' && status.reason === 'mods'
      ? status.details
      : [];
  });

  public runMods = computed(() =>
    isSetup() && savefileLoadStatus().state === 'ok'
      ? metaState().mods
      : undefined,
  );

  public rows = computed(() => {
    const enabled = getOption('modsEnabled');
    const language = languageChoice();
    const inRun = new Set((this.runMods() ?? []).map((ref) => ref.id));
    const rows = modsInstalled().map((mod) => {
      const id = mod.manifest?.id ?? mod.key;
      const usable = !!mod.bundle && mod.errors.length === 0;
      return {
        mod,
        id,
        trackKey: `${mod.source}:${mod.key}`,
        usable,
        enabledIndex: enabled.indexOf(id),
        enabledCount: enabled.length,
        inRun: inRun.has(id),
        isLanguage: mod.manifest?.kind === 'i18n',
        isLanguageInUse: language.source === 'mod' && language.modId === id,
        isOtherVersion: modGameVersionMismatch(
          mod.manifest?.gameVersion,
          localVersion()?.tag,
        ),
        canAddToRun:
          usable &&
          mod.manifest?.kind !== 'i18n' &&
          this.runMods() !== undefined &&
          !inRun.has(id),
      };
    });
    return sortBy(rows, [
      (row) => (row.enabledIndex >= 0 ? row.enabledIndex : Infinity),
      (row) => (row.inRun ? 0 : 1),
    ]);
  });

  public goHome = (): void => {
    void this.router.navigate(['/']);
  };

  reloadGame(): void {
    window.location.reload();
  }

  async rescan(): Promise<void> {
    await this.modsService.reload(true);
  }

  openFolder(): void {
    void modsDiskOpenFolder();
  }

  setEnabled(id: string, event: Event): void {
    modsSetEnabled(id, (event.target as HTMLInputElement).checked);
  }

  // Only New Games mods are ordered, and they lead the list, so list indices are load-order indices.
  public canDropAt = (index: number): boolean =>
    index < getOption('modsEnabled').length;

  onDrop(event: CdkDragDrop<unknown>): void {
    this.reorder(event.previousIndex, event.currentIndex);
  }

  reorder(fromIndex: number, toIndex: number): void {
    modsReorderEnabled(fromIndex, toIndex);
  }

  async importZip(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    await this.runBusy(async () => {
      const errors = await modsImportZip(file);
      if (errors.length > 0) {
        notifyError(
          t('mods.couldNotInstallThat', { errors: errors.join(' ') }),
        );
        return;
      }
      await this.modsService.reload();
      notifySuccess(t('mods.modInstalled'));
    });
  }

  async checkTranslation(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    await this.runBusy(async () => {
      const { report, errors } = await i18nCoverageCheckZip(file);
      if (!report) {
        notifyError(t('mods.couldNotCheckThat', { errors: errors.join(' ') }));
        return;
      }
      this.translationReport.set(report);
    });
  }

  protected onPanelEnter(event: AnimationCallbackEvent): void {
    this.anim.fadeIn(event.target, 200);
  }

  protected onPanelLeave(event: AnimationCallbackEvent): void {
    this.anim
      .fadeOut(event.target, 200)
      .then(() => event.animationComplete())
      .catch(() => event.animationComplete());
  }

  async useLanguage(mod: ModInstalled): Promise<void> {
    const manifest = mod.manifest;
    const translations = mod.bundle?.translations;
    if (!manifest || !translations) return;

    await this.runBusy(() =>
      languageChoose({
        source: 'mod',
        modId: manifest.id,
        locale: translations.locale,
      }),
    );
  }

  async addToRun(mod: ModInstalled): Promise<void> {
    const manifest = mod.manifest;
    const res = await this.addToRunSwal()?.fire();
    if (!res?.isConfirmed || !manifest) return;

    await this.runBusy(async () => {
      const failures = await modsAddToRun(manifest.id);
      if (failures.length > 0) {
        notifyError(
          t('mods.couldNotAddThat', { failures: failures.join(' ') }),
        );
        return;
      }
      notifySuccess(t('mods.wasAddedToYour', { name: manifest.name }));
    });
  }

  async remove(mod: ModInstalled): Promise<void> {
    const res = await this.removeSwal()?.fire();
    if (!res?.isConfirmed) return;

    const language = languageChoice();
    const isLanguageInUse =
      language.source === 'mod' && language.modId === mod.manifest?.id;

    await this.runBusy(async () => {
      await modsRemoveStored(mod);
      if (mod.modioId !== undefined) await modioUnsubscribe(mod.modioId);
      await this.modsService.reload();
      // Text is read once at load, so dropping the active language needs a reload to show English.
      if (isLanguageInUse) await languageReload();
    });
  }

  private async runBusy(work: () => Promise<void>): Promise<void> {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    try {
      await work();
    } finally {
      this.isBusy.set(false);
    }
  }
}
