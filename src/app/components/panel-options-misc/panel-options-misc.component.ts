import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { OptionsBaseComponent } from '@components/panel-options/option-base-page.component';
import { isDemoBuild } from '@helpers/demo/demo';
import { canAnalyticsActivate } from '@helpers/engine';
import { FFCardSectionComponent, FFIconHelpComponent } from '@felfhenor/ui';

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
