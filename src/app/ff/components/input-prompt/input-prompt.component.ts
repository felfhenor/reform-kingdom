import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { ffActionMap } from '@ff/input/ff-action-map';
import { ffGlyph } from '@ff/input/ff-glyphs';
import { FFInputService } from '@ff/input/ff-input.service';
import type { FFGamepadAction, FFGlyph } from '@ff/interfaces/ff-input';

@Component({
  selector: 'ff-input-prompt',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.ff-prompt-collapsed]': 'collapsed() || !activeGlyph()' },
  template: `
    @if (glyph(); as glyph) {
      <span
        [class]="'ff-glyph ff-glyph-' + input.family()"
        [style.line-height.em]="glyph.lineHeightEm"
        [textContent]="glyph.text"
        aria-hidden="true"
      ></span>
    }
  `,
})
export class FFInputPromptComponent {
  protected readonly input = inject(FFInputService);

  public action = input.required<FFGamepadAction>();
  public collapsed = input<boolean>(false);

  protected activeGlyph = computed(() => {
    if (this.input.mode() !== 'gamepad') return undefined;

    const family = this.input.family();
    return ffGlyph(family, ffActionMap(family)[this.action()]);
  });

  // Keeps the last glyph rendered so it can animate out instead of vanishing.
  protected glyph = linkedSignal<FFGlyph | undefined, FFGlyph | undefined>({
    source: this.activeGlyph,
    computation: (glyph, previous) => glyph ?? previous?.value,
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // A collapsed prompt cancels its parent's flex gap with a negative margin, which CSS can't read.
    afterNextRender(() => {
      const parent = host.parentElement;
      if (!parent) return;
      const style = getComputedStyle(parent);
      if (/flex|grid/.test(style.display)) {
        host.style.setProperty('--ff-prompt-gap', style.columnGap);
      }
    });
  }
}
