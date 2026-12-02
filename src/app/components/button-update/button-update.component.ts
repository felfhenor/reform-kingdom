import { Component, inject } from '@angular/core';
import { FFButtonComponent, FFButtonGlowDirective } from '@felfhenor/ui';
import { isInElectron } from '@helpers/engine/electron';
import { TPipe } from '@pipes/t.pipe';
import { MetaService } from '@services/meta.service';

@Component({
  selector: 'app-button-update',
  imports: [FFButtonComponent, TPipe, FFButtonGlowDirective],
  templateUrl: './button-update.component.html',
  styleUrl: './button-update.component.scss',
})
export class ButtonUpdateComponent {
  public meta = inject(MetaService);

  public shouldShowUpdate = !isInElectron();
}
