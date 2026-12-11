import { Component, computed } from '@angular/core';
import { ButtonConnectComponent } from '@components/button-connect/button-connect.component';
import { OptionsBaseComponent } from '@components/panel-options/option-base-page.component';
import { PanelOptionsAccessibilityComponent } from '@components/panel-options-accessibility/panel-options-accessibility.component';
import { PanelOptionsDebugComponent } from '@components/panel-options-debug/panel-options-debug.component';
import { PanelOptionsMiscComponent } from '@components/panel-options-misc/panel-options-misc.component';
import { PanelOptionsSavefileComponent } from '@components/panel-options-savefile/panel-options-savefile.component';
import { PanelOptionsUIComponent } from '@components/panel-options-ui/panel-options-ui.component';
import { AnalyticsClickDirective } from '@directives/analytics-click.directive';
import {
  FFButtonCloseComponent,
  FFButtonComponent,
  FFCardPageComponent,
  FFModalCloseDirective,
  FFPanelKeybindsComponent,
  FFTabDirective,
  FFTabsDirective,
  FFTriggerTabsDirective,
} from '@felfhenor/ui';
import { t } from '@helpers/i18n/i18n';
import { options } from '@helpers/state-options';
import type { OptionsTab, OptionsTabLink } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-panel-options',
  imports: [
    FFTabsDirective,
    FFTabDirective,
    FFButtonComponent,
    TPipe,
    FFTriggerTabsDirective,
    FFCardPageComponent,
    ButtonConnectComponent,
    AnalyticsClickDirective,
    PanelOptionsAccessibilityComponent,
    PanelOptionsDebugComponent,
    PanelOptionsMiscComponent,
    PanelOptionsSavefileComponent,
    PanelOptionsUIComponent,
    FFButtonCloseComponent,
    FFModalCloseDirective,
    FFPanelKeybindsComponent,
  ],
  templateUrl: './panel-options.component.html',
  styleUrl: './panel-options.component.scss',
})
export class PanelOptionsComponent extends OptionsBaseComponent {
  public readonly tabs: OptionsTabLink[] = [
    {
      name: t('panelOptions.ui'),
      link: 'UI',
      showIf: computed(() => true),
    },
    {
      name: t('panelOptions.accessibility'),
      link: 'Accessibility',
      showIf: computed(() => true),
    },
    {
      name: t('panelOptions.controls'),
      link: 'Controls',
      showIf: computed(() => true),
    },
    {
      name: t('panelOptions.savefile'),
      link: 'Savefile',
      showIf: computed(() => true),
    },
    {
      name: t('panelOptions.misc'),
      link: 'Misc',
      showIf: computed(() => true),
    },
    {
      name: 'Debug',
      link: 'Debug',
      showIf: computed(() => options().showDebug),
    },
  ];

  public activeTab = computed(() => options()['optionsTab']);

  public changeActiveTab(tab: OptionsTab): void {
    this.setOption('optionsTab', tab);
  }
}
