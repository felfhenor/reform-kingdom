import { t } from '@helpers/i18n/i18n';
import {
  afterNextRender,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
} from '@angular/core';
import { FFFocusService } from '@ff/focus/ff-focus.service';
import { ffCycleStep } from '@ff/input/ff-cycle-step';
import { ffGamepadOn } from '@ff/input/ff-gamepad-on';
import { ffModalHasAnyOpen } from '@ff/modal/ff-modal-stack';
import { worldPartyState } from '@helpers/state-game';
import type { CharacterId } from '@interfaces';

// Hero pickers are tab strips (aria-selected) or list rows (aria-current); tabs win, since a page can hold other selected rows.
const SELECTED_HERO_SELECTORS = [
  '[role="tab"][aria-selected="true"]',
  '[aria-current="true"]',
];

// Injection context only; LT/RT step through the party while the calling component is visible.
export function gamepadBindHeroCycle(
  currentId: () => CharacterId | undefined,
  select: (characterId: CharacterId) => void,
  partyIds: () => CharacterId[] = () =>
    worldPartyState().map((character) => character.id),
): void {
  const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const injector = inject(Injector);
  const focus = inject(FFFocusService);
  const focusSelectedHero = () => {
    focus.releaseFocusOnChange();
    const hero = SELECTED_HERO_SELECTORS.map((selector) =>
      element.querySelector<HTMLElement>(selector),
    ).find(Boolean);
    if (hero) focus.focusElement(hero);
  };
  const options = {
    element,
    enabled: () => partyIds().length > 1 && !ffModalHasAnyOpen(),
    label: () => t('gamepad.switchHero'),
  };
  const step = (direction: 1 | -1) => {
    const id = currentId();
    if (!id) return;

    // Focus follows the hero picker, not into lists keyed on the hero (ffFocusOnChange).
    focus.holdFocusOnChange();
    select(ffCycleStep(partyIds(), id, direction));
    afterNextRender(focusSelectedHero, { injector });
  };

  ffGamepadOn('subPrev', () => step(-1), options);
  ffGamepadOn('subNext', () => step(1), options);
  // If the host dies before its afterNextRender, the hold would otherwise never release.
  inject(DestroyRef).onDestroy(() => focus.releaseFocusOnChange());
}
