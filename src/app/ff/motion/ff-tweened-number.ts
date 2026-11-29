import {
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
  type Signal,
} from '@angular/core';
import { FFMotionService } from '@ff/motion/ff-motion.service';
import type { JSAnimation } from 'animejs';

// Shows `source()` from the first render (never a 0 that then fills in), tweens to it on every change after, and
// cancels an in-flight tween before starting the next so a rapid re-trigger can't race it.
// Must be called from an injection context (a field initializer or constructor).
export function ffInjectTweenedNumber(
  source: () => number,
  enabled: () => boolean = () => true,
): Signal<number> {
  const anim = inject(FFMotionService);
  const display = signal(0);
  const isReady = signal(false);
  let currentTween: JSAnimation | undefined;

  inject(DestroyRef).onDestroy(() => currentTween?.pause());

  effect(() => {
    const target = source();
    untracked(() => {
      if (!isReady() || !enabled()) {
        currentTween?.pause();
        display.set(target);
        isReady.set(true);
        return;
      }
      currentTween?.pause();
      currentTween = anim.tweenNumber(display(), target, (v) => display.set(v));
    });
  });

  return computed(() => (isReady() ? display() : source()));
}
