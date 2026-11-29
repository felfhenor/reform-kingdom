import { EnumLabelPipe } from '@pipes/enum-label.pipe';
import { t } from '@helpers/i18n/i18n';
import { FFStepperDirective } from '@ff/controls/ff-stepper.directive';
import { FFSelectDirective } from '@ff/controls/ff-select.directive';
import { DecimalPipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OptionsBaseComponent } from '@components/panel-options/option-base-page.component';
import { playSFX } from '@helpers/engine';
import { isInElectron } from '@helpers/engine/electron';
import {
  electronWindowOnChange,
  electronWindowSetFullscreen,
  electronWindowSetSize,
  electronWindowState,
  windowSizeChoices,
  windowSizeCurrentId,
} from '@helpers/engine/electron-window.ui';
import { languageChoice, languageChoiceKey } from '@helpers/i18n/i18n-language';
import {
  languageChoose,
  languagePickerOptions,
} from '@helpers/mod/mod-language.ui';
import { defaultOptions } from '@helpers/state-options';
import type {
  AdventureLogEntryKind,
  DesktopNotificationCategory,
  ElectronWindowState,
  WindowDisplayMode,
} from '@interfaces';
import { NgSelectComponent } from '@ng-select/ng-select';
import { TPipe } from '@pipes/t.pipe';
import { FFIconHelpComponent } from '@ff/components/icon-help/icon-help.component';
import { FFCardSectionComponent } from '@ff/components/card-section/card-section.component';

type FrameRateChoice = { label: string; value: number };
type DisplayModeChoice = { label: string; value: WindowDisplayMode };

@Component({
  selector: 'app-panel-options-ui',
  imports: [
    FFCardSectionComponent,
    FFIconHelpComponent,
    EnumLabelPipe,
    FFStepperDirective,
    FFSelectDirective,
    DecimalPipe,
    FormsModule,
    NgSelectComponent,
    TPipe,
  ],
  templateUrl: './panel-options-ui.component.html',
  styleUrl: './panel-options-ui.component.scss',
})
export class PanelOptionsUIComponent extends OptionsBaseComponent {
  public readonly mapFrameRateChoices: FrameRateChoice[] = [
    { label: t('panelOptionsUi.fps', { fps: 15 }), value: 15 },
    { label: t('panelOptionsUi.fps', { fps: 30 }), value: 30 },
    { label: t('panelOptionsUi.fps', { fps: 60 }), value: 60 },
  ];

  public mapFrameRate = signal<number>(this.getOption('mapFrameRate'));

  public readonly isElectron = isInElectron();

  public readonly displayModeChoices: DisplayModeChoice[] = [
    { label: t('panelOptionsUi.windowed'), value: 'windowed' },
    { label: t('panelOptionsUi.fullscreen'), value: 'fullscreen' },
  ];

  public windowState = signal<ElectronWindowState | undefined>(undefined);

  // From the defaults, not the saved option, so kinds no longer in the game don't linger in the list.
  public readonly adventureLogKinds = Object.keys(
    defaultOptions().adventureLogOverlayKinds,
  ) as AdventureLogEntryKind[];

  public readonly desktopNotificationKinds = Object.keys(
    defaultOptions().desktopNotificationKinds,
  ) as DesktopNotificationCategory[];

  public readonly languageOptions = computed(() => languagePickerOptions());
  public readonly languageKey = computed(() =>
    languageChoiceKey(languageChoice()),
  );

  // Linked to the real window state so a rejected pick snaps back instead of lingering in the select.
  public displayMode = linkedSignal<
    ElectronWindowState | undefined,
    WindowDisplayMode
  >({
    source: this.windowState,
    computation: (state) => (state?.fullscreen ? 'fullscreen' : 'windowed'),
  });

  public windowSizeId = linkedSignal<
    ElectronWindowState | undefined,
    string | undefined
  >({
    source: this.windowState,
    computation: (state) => (state ? windowSizeCurrentId(state) : undefined),
  });

  public windowSizeChoices = computed(() => {
    const state = this.windowState();
    return state ? windowSizeChoices(state) : [];
  });

  constructor() {
    super();
    if (!this.isElectron) return;

    const unsubscribe = electronWindowOnChange((state) =>
      this.windowState.set(state),
    );
    inject(DestroyRef).onDestroy(() => unsubscribe?.());
    void this.refreshWindowState();
  }

  chooseLanguage(key: string): void {
    const option = this.languageOptions().find((opt) => opt.key === key);
    if (option) void languageChoose(option.choice);
  }

  public async setDisplayMode(mode: WindowDisplayMode): Promise<void> {
    this.windowState.set(
      await electronWindowSetFullscreen(mode === 'fullscreen'),
    );
  }

  public async setWindowSize(id: string): Promise<void> {
    const choice = this.windowSizeChoices().find((c) => c.id === id);
    if (!choice) return;

    this.windowState.set(await electronWindowSetSize(choice));
  }

  private async refreshWindowState(): Promise<void> {
    this.windowState.set(await electronWindowState());
  }

  public toggleAdventureLogOverlayKind(kind: AdventureLogEntryKind): void {
    const kinds = this.getOption('adventureLogOverlayKinds');
    this.setOption('adventureLogOverlayKinds', {
      ...kinds,
      [kind]: !kinds[kind],
    });
  }

  public toggleDesktopNotificationKind(
    kind: DesktopNotificationCategory,
  ): void {
    const kinds = this.getOption('desktopNotificationKinds');
    this.setOption('desktopNotificationKinds', {
      ...kinds,
      [kind]: !kinds[kind],
    });
  }

  public playSampleSFX() {
    playSFX('ui-click', 0);
  }
}
