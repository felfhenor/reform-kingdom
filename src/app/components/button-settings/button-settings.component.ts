import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { Component } from '@angular/core';
import { FFModalComponent } from '@ff/components/modal/modal.component';
import { PanelOptionsComponent } from '@components/panel-options/panel-options.component';
import { FFModalOpenDirective } from '@ff/modal/ff-modal-open.directive';
import { FFTeleportToDirective } from '@ff/portal/ff-teleport-to.directive';

@Component({
  selector: 'app-button-settings',
  imports: [
    FFButtonComponent,
    TPipe,
    FFModalComponent,
    PanelOptionsComponent,
    FFTeleportToDirective,
    FFModalOpenDirective,
  ],
  templateUrl: './button-settings.component.html',
  styleUrl: './button-settings.component.scss',
})
export class ButtonSettingsComponent {}
