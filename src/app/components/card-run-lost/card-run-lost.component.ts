import { TPipe } from '@pipes/t.pipe';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
} from '@angular/core';
import { ButtonRunEndComponent } from '@components/button-run-end/button-run-end.component';
import { ffGamepadBlockBehindOverlay } from '@ff/input/ff-gamepad-helpers';
import { ffHotkeysBlockOutside } from '@ff/input/ff-hotkeys-block';
import { closeAllMenus } from '@helpers/engine/ui';
import { saveGameState } from '@helpers/state-game';
import { AnimationService } from '@services/animation.service';

@Component({
  selector: 'app-card-run-lost',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, ButtonRunEndComponent],
  templateUrl: './card-run-lost.component.html',
  styleUrl: './card-run-lost.component.scss',
})
export class CardRunLostComponent {
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const fadeIn = inject(AnimationService).fadeIn(host, 600);
    const unblock = ffHotkeysBlockOutside(host);
    ffGamepadBlockBehindOverlay();

    // The held gameloop never autosaves again, so a reload would otherwise undo the loss.
    void saveGameState();
    closeAllMenus();
    afterNextRender(() => host.querySelector('button')?.focus());

    inject(DestroyRef).onDestroy(() => {
      unblock();
      fadeIn.pause();
    });
  }
}
