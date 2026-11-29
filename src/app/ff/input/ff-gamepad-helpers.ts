import { DestroyRef, effect, ElementRef, inject } from '@angular/core';
import { FFFocusService } from '@ff/focus/ff-focus.service';
import { FF_DIRECTIONS } from '@ff/input/ff-action-map';
import { ffCycleStep } from '@ff/input/ff-cycle-step';
import { ffGamepadOn } from '@ff/input/ff-gamepad-on';
import { FF_GAMEPAD_PRIORITY } from '@ff/input/ff-gamepad-priority';
import { FFInputService } from '@ff/input/ff-input.service';
import { FF_TRANSLATE } from '@ff/input/ff-tokens';
import type { FFGamepadAction, FFInputMode } from '@ff/interfaces/ff-input';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import type { Instance, ReferenceElement } from 'tippy.js';

const OVERLAY_BLOCKED_ACTIONS: FFGamepadAction[] = [
  'tabPrev',
  'tabNext',
  'pause',
  'rightStick',
  'subPrev',
  'subNext',
  'context',
  'details',
  'back',
];

// Full-screen overlays sit outside the modal stack; injection context only.
export function ffGamepadBlockBehindOverlay(): void {
  OVERLAY_BLOCKED_ACTIONS.forEach((action) =>
    ffGamepadOn(action, () => true, { priority: FF_GAMEPAD_PRIORITY.overlay }),
  );

  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const unregister = inject(FFFocusService).registerScope(
    FF_GAMEPAD_PRIORITY.overlay,
    () => host,
  );
  inject(DestroyRef).onDestroy(unregister);
}

// A tip anchored inside a focusable (e.g. a slot's item art) never gets focus itself, so it opts in with .ff-focus-tip.
function gamepadInnerTip(element: Element): Instance | undefined {
  const anchor = element.querySelector<ReferenceElement>('.ff-focus-tip');
  return anchor?._tippy;
}

// Injection context only.
export function ffGamepadBindFocusTips(): void {
  const ffInput = inject(FFInputService);
  let shown: Instance | undefined;
  const hide = () => {
    if (shown && !shown.state.isDestroyed) shown.hide();
    shown = undefined;
  };
  effect(() => {
    if (ffInput.mode() !== 'gamepad') hide();
  });
  const onFocusIn = (event: FocusEvent) => {
    hide();
    if (ffInput.mode() !== 'gamepad' || !(event.target instanceof Element))
      return;

    shown = gamepadInnerTip(event.target);
    shown?.show();
  };

  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', hide);
  inject(DestroyRef).onDestroy(() => {
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('focusout', hide);
  });
}

function gamepadInspectStops(host: HTMLElement, selector: string): Instance[] {
  const owner = document.activeElement?.closest(selector);
  if (!owner || !host.contains(owner)) return [];
  return [...owner.querySelectorAll<ReferenceElement>('.ff-inspect-tip')]
    .map((anchor) => anchor._tippy)
    .filter((tip) => !!tip);
}

// Injection context only; L3 pages through the .ff-inspect-tip tips inside the focused `selector` without moving focus.
export function ffGamepadBindInspectTips(
  selector: string,
  canInspect: () => boolean,
): void {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const ffInput = inject(FFInputService);
  const translate = inject(FF_TRANSLATE);
  const stops = () => gamepadInspectStops(host, selector);
  let shown: Instance | undefined;
  const show = (tip?: Instance) => {
    if (tip === shown) return;
    if (shown && !shown.state.isDestroyed) shown.hide();
    shown = tip;
    tip?.show();
  };
  effect(() => {
    if (!canInspect() || ffInput.mode() !== 'gamepad') show(undefined);
  });
  // A tab switch, pause menu or focus jump silences the close buttons, so the tip must close itself.
  const stopRefresh = ffInput.onRefresh(() => {
    if (!shown) return;
    if (!ffInput.isElementActive(host) || !stops().includes(shown))
      show(undefined);
  });
  inject(DestroyRef).onDestroy(() => {
    stopRefresh();
    show(undefined);
  });

  const options = {
    priority: FF_GAMEPAD_PRIORITY.popover,
    element: host,
    enabled: () => !!shown,
  };
  ffGamepadOn('leftStick', () => show(shown ? undefined : stops()[0]), {
    ...options,
    enabled: () => !!shown || (canInspect() && stops().length > 0),
    label: () =>
      shown ? translate('gamepad.close') : translate('gamepad.inspect'),
  });
  ffGamepadOn('back', () => show(undefined), {
    ...options,
    label: () => translate('gamepad.close'),
  });
  FF_DIRECTIONS.forEach((direction) => {
    const step = direction === 'left' || direction === 'up' ? -1 : 1;
    ffGamepadOn(direction, () => show(ffCycleStep(stops(), shown, step)), {
      ...options,
      label: () => translate('gamepad.browse'),
    });
  });
}

// A pad press is easier to misfire than a click, so destructive pad actions confirm first; the swal's (confirm) runs the action.
export function ffGamepadConfirmFirst(
  mode: FFInputMode,
  swal: SwalComponent | undefined,
  run: () => void,
): void {
  if (mode === 'gamepad' && swal) {
    void swal.fire();
    return;
  }
  run();
}
