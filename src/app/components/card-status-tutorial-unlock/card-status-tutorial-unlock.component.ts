import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FFButtonGlowDirective } from '@ff/motion/ff-button-glow.directive';
import { CardStatusBubbleComponent } from '@components/card-status-bubble/card-status-bubble.component';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { tutorialStart } from '@helpers/tutorial/tutorial-engine.ui';
import type { TutorialUnlockStatusEntry } from '@interfaces';

@Component({
  selector: 'app-card-status-tutorial-unlock',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    TPipe,
    FFButtonGlowDirective,
    CardStatusBubbleComponent,
    FFIconComponent,
  ],
  templateUrl: './card-status-tutorial-unlock.component.html',
  styleUrl: './card-status-tutorial-unlock.component.scss',
})
export class CardStatusTutorialUnlockComponent {
  public entry = input.required<TutorialUnlockStatusEntry>();
  public expanded = input<boolean>(false);

  public select(): void {
    tutorialStart(this.entry().tutorialId);
  }
}
