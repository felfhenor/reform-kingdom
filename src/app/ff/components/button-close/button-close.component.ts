import { Component, computed, inject, input } from '@angular/core';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFInputPromptComponent } from '@ff/components/input-prompt/input-prompt.component';
import { FFInputService } from '@ff/input/ff-input.service';
import { FF_TRANSLATE } from '@ff/input/ff-tokens';

@Component({
  selector: 'ff-button-close',
  imports: [FFIconComponent, FFButtonComponent, FFInputPromptComponent],
  templateUrl: './button-close.component.html',
  styleUrl: './button-close.component.scss',
})
export class FFButtonCloseComponent {
  private readonly ffInput = inject(FFInputService);
  private readonly t = inject(FF_TRANSLATE);

  // Only where B actually closes this, e.g. the topmost modal.
  public showBackPrompt = input<boolean>(false);

  protected label = computed(() => this.t('gamepad.close'));

  protected isGamepadMode = computed(() => this.ffInput.mode() === 'gamepad');
}
