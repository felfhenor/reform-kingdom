import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { OptionsBaseComponent } from '@components/panel-options/option-base-page.component';
import { isDemoBuild } from '@helpers/demo/demo';
import { canAnalyticsActivate } from '@helpers/engine';
import { FFIconHelpComponent } from '@ff/components/icon-help/icon-help.component';
import { FFCardSectionComponent } from '@ff/components/card-section/card-section.component';

@Component({
  selector: 'app-panel-options-misc',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFCardSectionComponent, FFIconHelpComponent, TPipe],
  templateUrl: './panel-options-misc.component.html',
  styleUrl: './panel-options-misc.component.scss',
})
export class PanelOptionsMiscComponent extends OptionsBaseComponent {
  public readonly canAnalyticsActivate = canAnalyticsActivate;
  public readonly isDemo = isDemoBuild();
}
