import {
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  input,
  untracked,
} from '@angular/core';
import { ffIsPageVisible } from '@ff/dom/ff-page-visibility';
import { FFMotionService } from '@ff/motion/ff-motion.service';
import type { JSAnimation } from 'animejs';

// Watches a numeric value and spawns a floating "+N"/"-N" indicator on the host whenever it changes.
// `ffFloatDeltaEnabled` guards a component reused for unrelated values (e.g. an @for
// row tracked by index) from playing a popup as if its own value changed.
@Directive({
  selector: '[ffFloatDelta]',
})
export class FFFloatDeltaDirective {
  private anim = inject(FFMotionService);
  private el = inject(ElementRef<HTMLElement>);

  public ffFloatDelta = input.required<number>();
  public ffFloatDeltaEnabled = input(true);

  private hasInitialized = false;
  private previous = 0;
  private currentAnim?: JSAnimation;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.currentAnim?.pause());

    effect(() => {
      const value = this.ffFloatDelta();
      untracked(() => {
        if (!this.hasInitialized) {
          this.hasInitialized = true;
          this.previous = value;
          return;
        }
        const delta = value - this.previous;
        this.previous = value;
        if (delta === 0 || !this.ffFloatDeltaEnabled() || !ffIsPageVisible())
          return;
        this.currentAnim = this.anim.floatDelta(this.el.nativeElement, delta);
      });
    });
  }
}
