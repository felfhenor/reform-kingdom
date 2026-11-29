import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { Component, inject } from '@angular/core';
import { DisableOutsideElectronDirective } from '@directives/disable-outside-electron.directive';
import { MetaService } from '@services/meta.service';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';

@Component({
  selector: 'app-button-quit',
  imports: [
    FFButtonComponent,
    TPipe,
    SweetAlert2Module,
    DisableOutsideElectronDirective,
  ],
  templateUrl: './button-quit.component.html',
  styleUrl: './button-quit.component.scss',
})
export class ButtonQuitComponent {
  public meta = inject(MetaService);
}
