import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { FFFocusService } from '@ff/focus/ff-focus.service';
import { ffGamepadOn } from '@ff/input/ff-gamepad-on';
import { FF_GAMEPAD_PRIORITY } from '@ff/input/ff-gamepad-priority';
import { FF_TRANSLATE } from '@ff/input/ff-tokens';
import { FFMotionService } from '@ff/motion/ff-motion.service';

@Component({
  selector: 'ff-button-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFIconComponent, FFButtonComponent],
  templateUrl: './button-menu.component.html',
})
export class FFButtonMenuComponent {
  private anim = inject(FFMotionService);
  private t = inject(FF_TRANSLATE);
  private focus = inject(FFFocusService);

  public label = input<string>('');
  public color = input<'primary' | 'neutral'>('neutral');
  public menuAriaLabel = input.required<string>();

  private toggleButton =
    viewChild<ElementRef<HTMLButtonElement>>('toggleButton');

  protected isOpen = signal(false);

  protected toggleClass = computed(() => [
    this.color() === 'primary' ? 'btn-primary' : 'btn-neutral',
    this.label() ? '' : 'px-2',
  ]);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const onPointerDown = (event: PointerEvent) => {
      if (!host.contains(event.target as Node)) this.close();
    };
    // Stopped so host-level Escape handlers don't also fire.
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !this.isOpen()) return;
      event.stopImmediatePropagation();
      this.close();
    };
    // The open menu sits over everything, so B closes it before any modal or page back.
    ffGamepadOn('back', () => this.closeFromGamepad(), {
      element: host,
      priority: FF_GAMEPAD_PRIORITY.popover,
      enabled: () => this.isOpen(),
      label: () => this.t('gamepad.close'),
    });

    document.addEventListener('pointerdown', onPointerDown, { capture: true });
    window.addEventListener('keydown', onKeydown, { capture: true });
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('pointerdown', onPointerDown, {
        capture: true,
      });
      window.removeEventListener('keydown', onKeydown, { capture: true });
    });
  }

  protected onMenuEnter(event: AnimationCallbackEvent): void {
    this.anim.fadeIn(event.target, 150);
  }

  protected onMenuLeave(event: AnimationCallbackEvent): void {
    this.anim
      .fadeOut(event.target, 150)
      .then(() => event.animationComplete())
      .catch(() => event.animationComplete());
  }

  public close(): void {
    this.isOpen.set(false);
  }

  private closeFromGamepad(): void {
    this.close();
    const toggle = this.toggleButton()?.nativeElement;
    if (toggle) this.focus.focusElement(toggle);
  }

  protected toggle(): void {
    this.isOpen.update((open) => !open);
  }
}
