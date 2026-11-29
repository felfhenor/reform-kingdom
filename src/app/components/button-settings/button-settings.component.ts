import { TPipe } from '@pipes/t.pipe';
import { Component } from '@angular/core';
import { FFModalComponent } from '@ff/components/modal/modal.component';
import { PanelOptionsComponent } from '@components/panel-options/panel-options.component';
import { FFModalOpenDirective } from '@ff/modal/ff-modal-open.directive';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { FFTeleportToDirective } from '@ff/portal/ff-teleport-to.directive';

@Component({
  selector: 'app-button-settings',
  imports: [
    TPipe,
    FFSfxDirective,
    FFModalComponent,
    PanelOptionsComponent,
    FFTeleportToDirective,
    FFModalOpenDirective,
  ],
  templateUrl: './button-settings.component.html',
  styleUrl: './button-settings.component.scss',
})
export class ButtonSettingsComponent {}
