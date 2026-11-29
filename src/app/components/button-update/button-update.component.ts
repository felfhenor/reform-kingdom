import { TPipe } from '@pipes/t.pipe';
import { Component, inject } from '@angular/core';
import { FFButtonGlowDirective } from '@ff/motion/ff-button-glow.directive';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { isInElectron } from '@helpers/engine/electron';
import { MetaService } from '@services/meta.service';

@Component({
  selector: 'app-button-update',
  imports: [TPipe, FFButtonGlowDirective, FFSfxDirective],
  templateUrl: './button-update.component.html',
  styleUrl: './button-update.component.scss',
})
export class ButtonUpdateComponent {
  public meta = inject(MetaService);

  public shouldShowUpdate = !isInElectron();
}
