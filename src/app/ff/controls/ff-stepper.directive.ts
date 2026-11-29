import { FF_TRANSLATE } from '@ff/input/ff-tokens';
import {
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { ffNearestControlLabel } from '@ff/controls/ff-control-label';
import { FFFocusRowDirective } from '@ff/focus/ff-focus-row.directive';
import { FFNumberPopupService } from '@ff/controls/ff-number-popup.service';
import { ffTitleCase } from '@ff/controls/ff-select-title';
import { ffGamepadOn } from '@ff/input/ff-gamepad-on';
import { ffStepNumber } from '@ff/controls/ff-number-step';
import type {
  FFNumberBounds,
  FFNumberPopupRequest,
} from '@ff/interfaces/ff-input';

function ffNumberAttribute(value: string): number | undefined {
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// Controller A on a focused number/range input opens the number popup. Left/right nudge a focused slider; otherwise the D-pad moves past.
@Directive({
  selector: 'input[ffStepper]',
})
export class FFStepperDirective {
  private readonly t = inject(FF_TRANSLATE);
  private readonly host =
    inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly popup = inject(FFNumberPopupService);

  // Popup title; falls back to the nearest label before the input.
  public ffStepper = input<string>('');

  private request?: FFNumberPopupRequest;

  constructor() {
    const host = this.host;
    const row = inject(FFFocusRowDirective, { optional: true })?.element;
    ffGamepadOn('confirm', () => this.openPopup(), {
      element: row ?? host,
      enabled: () =>
        !host.disabled &&
        (row
          ? row.contains(document.activeElement)
          : document.activeElement === host),
      label: () => this.t('gamepad.edit'),
    });

    const isSliderFocused = () =>
      !host.disabled &&
      host.type === 'range' &&
      document.activeElement === host;
    ffGamepadOn('left', () => this.nudge(-1), {
      element: host,
      enabled: isSliderFocused,
    });
    ffGamepadOn('right', () => this.nudge(1), {
      element: host,
      enabled: isSliderFocused,
    });

    inject(DestroyRef).onDestroy(() => {
      if (this.request) this.popup.closeIf(this.request);
    });
  }

  private openPopup(): void {
    const host = this.host;
    this.request = {
      title:
        this.ffStepper() ||
        ffTitleCase(ffNearestControlLabel(host) ?? '') ||
        undefined,
      value: this.currentValue(),
      ...this.bounds(),
      commit: (value) => this.commit(value),
    };
    this.popup.open(this.request);
  }

  private nudge(steps: number): void {
    this.commit(ffStepNumber(this.currentValue(), steps, this.bounds()));
  }

  private currentValue(): number {
    return (
      ffNumberAttribute(this.host.value) ??
      ffNumberAttribute(this.host.min) ??
      0
    );
  }

  private bounds(): FFNumberBounds {
    return {
      min: ffNumberAttribute(this.host.min),
      max: ffNumberAttribute(this.host.max),
      step: ffNumberAttribute(this.host.step) ?? 1,
    };
  }

  // Fires the same events typing or dragging would, so existing (input)/(change) bindings pick it up.
  private commit(value: number): void {
    this.host.value = String(value);
    this.host.dispatchEvent(new Event('input', { bubbles: true }));
    this.host.dispatchEvent(new Event('change', { bubbles: true }));
  }
}
