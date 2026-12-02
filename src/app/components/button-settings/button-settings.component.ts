import { Component } from '@angular/core';
import { PanelOptionsComponent } from '@components/panel-options/panel-options.component';
import {
  FFButtonComponent,
  FFModalComponent,
  FFModalOpenDirective,
  FFTeleportToDirective,
} from '@felfhenor/ui';
import { TPipe } from '@pipes/t.pipe';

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
