import { TPipe } from '@pipes/t.pipe';
import { Component, inject } from '@angular/core';
import { DisableOutsideElectronDirective } from '@directives/disable-outside-electron.directive';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { MetaService } from '@services/meta.service';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';

@Component({
  selector: 'app-button-quit',
  imports: [
    TPipe,
    SweetAlert2Module,
    FFSfxDirective,
    DisableOutsideElectronDirective,
  ],
  templateUrl: './button-quit.component.html',
  styleUrl: './button-quit.component.scss',
})
export class ButtonQuitComponent {
  public meta = inject(MetaService);
}
