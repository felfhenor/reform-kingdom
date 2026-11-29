import { Component, computed, inject, input } from '@angular/core';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFInputPromptComponent } from '@ff/components/input-prompt/input-prompt.component';
import { FFInputService } from '@ff/input/ff-input.service';

@Component({
  selector: 'ff-button-close',
  imports: [FFIconComponent, FFButtonComponent, FFInputPromptComponent],
  templateUrl: './button-close.component.html',
  styleUrl: './button-close.component.scss',
})
export class FFButtonCloseComponent {
  private readonly ffInput = inject(FFInputService);

  // Only where B actually closes this, e.g. the topmost modal.
  public showBackPrompt = input<boolean>(false);

  protected isGamepadMode = computed(() => this.ffInput.mode() === 'gamepad');
}
