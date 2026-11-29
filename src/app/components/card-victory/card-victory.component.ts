import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonRunEndComponent } from '@components/button-run-end/button-run-end.component';
import { ffGamepadBlockBehindOverlay } from '@ff/input/ff-gamepad-helpers';
import { ffHotkeysBlockOutside } from '@ff/input/ff-hotkeys-block';
import { victoryPopupDismiss } from '@helpers/lore/outro.ui';
import { AnimationService } from '@services/animation.service';

@Component({
  selector: 'app-card-victory',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFButtonComponent, TPipe, ButtonRunEndComponent],
  templateUrl: './card-victory.component.html',
  styleUrl: './card-victory.component.scss',
})
export class CardVictoryComponent {
  private anim = inject(AnimationService);
  private backdrop = viewChild.required<ElementRef<HTMLElement>>('backdrop');
  private card = viewChild.required<ElementRef<HTMLElement>>('card');
  private continueButton = viewChild.required('continueButton', {
    read: ElementRef,
  });
  public isDismissing = signal(false);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const fadeIn = this.anim.fadeIn(host, 600);
    afterNextRender(() => this.continueButton().nativeElement.focus());

    const unblock = ffHotkeysBlockOutside(host);
    ffGamepadBlockBehindOverlay();
    inject(DestroyRef).onDestroy(() => {
      unblock();
      fadeIn.pause();
    });
  }

  public dismiss(): void {
    if (this.isDismissing()) return;

    this.isDismissing.set(true);
    this.anim.dismissOverlay(this.backdrop().nativeElement);
    void this.anim
      .shatterIntoSmoke(this.card().nativeElement)
      .catch(() => undefined)
      .then(() => victoryPopupDismiss());
  }
}
