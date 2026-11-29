import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import { FFSelectDirective } from '@ff/controls/ff-select.directive';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OptionsBaseComponent } from '@components/panel-options/option-base-page.component';
import { isMotionReducedBySystem } from '@helpers/engine/motion';
import type { MotionPreference, UiScale } from '@interfaces';
import { NgSelectComponent } from '@ng-select/ng-select';
import { FFIconHelpComponent } from '@ff/components/icon-help/icon-help.component';
import { FFCardSectionComponent } from '@ff/components/card-section/card-section.component';

type MapZoomChoice = { label: string; value: number };
type UiScaleChoice = { label: string; value: UiScale };
type MotionChoice = { label: string; value: MotionPreference };

@Component({
  selector: 'app-panel-options-accessibility',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFCardSectionComponent,
    FFIconHelpComponent,
    TPipe,
    FFSelectDirective,
    FormsModule,
    NgSelectComponent,
  ],
  templateUrl: './panel-options-accessibility.component.html',
  styleUrl: './panel-options-accessibility.component.scss',
})
export class PanelOptionsAccessibilityComponent extends OptionsBaseComponent {
  public readonly mapZoomChoices: MapZoomChoice[] = [
    { label: '100%', value: 1 },
    { label: '125%', value: 1.25 },
    { label: '150%', value: 1.5 },
    { label: '200%', value: 2 },
  ];

  public readonly uiScaleChoices: UiScaleChoice[] = [
    { label: t('panelOptionsAccessibility.auto'), value: 'auto' },
    { label: '100%', value: 1 },
    { label: '125%', value: 1.25 },
    { label: '150%', value: 1.5 },
    { label: '200%', value: 2 },
  ];

  public mapZoom = signal<number>(this.getOption('mapZoom'));
  public uiScale = signal<UiScale>(this.getOption('uiScale'));
  public motionPreference = signal<MotionPreference>(
    this.getOption('motionPreference') ?? 'system',
  );

  public readonly motionChoices = computed<MotionChoice[]>(() => [
    {
      label: isMotionReducedBySystem()
        ? t('panelOptionsAccessibility.followSystemOn')
        : t('panelOptionsAccessibility.followSystemOff'),
      value: 'system',
    },
    { label: t('panelOptionsAccessibility.reducedMotionOn'), value: 'reduced' },
    { label: t('panelOptionsAccessibility.normalMotionOff'), value: 'full' },
  ]);
}
