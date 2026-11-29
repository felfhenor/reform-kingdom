import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { OptionsBaseComponent } from '@components/panel-options/option-base-page.component';
import { isDemoBuild } from '@helpers/demo/demo';
import { canAnalyticsActivate } from '@helpers/engine';
import { TippyDirective } from '@ngneat/helipopper';

@Component({
  selector: 'app-panel-options-misc',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, FFIconComponent, TippyDirective],
  templateUrl: './panel-options-misc.component.html',
  styleUrl: './panel-options-misc.component.scss',
})
export class PanelOptionsMiscComponent extends OptionsBaseComponent {
  public readonly canAnalyticsActivate = canAnalyticsActivate;
  public readonly isDemo = isDemoBuild();
}
