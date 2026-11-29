import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { Component } from '@angular/core';
import { AnalyticsClickDirective } from '@directives/analytics-click.directive';
import { legacyLoad } from '@helpers/legacy/legacy';
import { savefileBundleCreate } from '@helpers/savefile/savefile-bundle';
import { savefileExportDownload } from '@helpers/savefile/savefile-load.ui';
import { gamestate } from '@helpers/state-game';

@Component({
  selector: 'app-button-savefile-export',
  imports: [FFButtonComponent, TPipe, AnalyticsClickDirective],
  templateUrl: './button-savefile-export.component.html',
  styleUrl: './button-savefile-export.component.scss',
})
export class ButtonSavefileExportComponent {
  exportSavefile() {
    savefileExportDownload(
      savefileBundleCreate(gamestate(), legacyLoad()),
      `${Date.now()}.rek`,
    );
  }
}
