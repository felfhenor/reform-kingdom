import {
  DestroyRef,
  effect,
  inject,
  untracked,
  type Signal,
} from '@angular/core';
import { TippyService } from '@ngneat/helipopper';
import type { TippyInstance } from '@ngneat/helipopper/config';
import type { Subscription } from 'rxjs';

// Shows `text` only while the button is disabled. Tippy won't open from a disabled element, so it's
// triggered from `target` (an overlay inside the button); disabled isn't a signal, so the attribute is watched.
export function ffBindDisabledTooltip(
  host: HTMLButtonElement,
  target: Signal<HTMLElement | undefined>,
  text: Signal<string | undefined>,
): void {
  const tippy = inject(TippyService);
  let instance: TippyInstance | undefined;
  let subscription: Subscription | undefined;
  let shownText: string | undefined;

  const clear = () => {
    subscription?.unsubscribe();
    instance?.destroy();
    instance = undefined;
    shownText = undefined;
  };

  const sync = () => {
    const triggerTarget = untracked(target);
    const next = host.disabled && triggerTarget ? untracked(text) : undefined;
    if (next === shownText) return;
    clear();
    if (!next) return;
    shownText = next;
    subscription = tippy
      .create(host, next, { triggerTarget })
      .subscribe((created) => (instance = created));
  };

  effect(() => {
    text();
    target();
    sync();
  });
  const observer = new MutationObserver(sync);
  observer.observe(host, { attributes: true, attributeFilter: ['disabled'] });
  inject(DestroyRef).onDestroy(() => {
    observer.disconnect();
    clear();
  });
}
