import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ffBindDisabledTooltip } from '@ff/components/button/ff-disabled-tooltip';
import { FFInputPromptComponent } from '@ff/components/input-prompt/input-prompt.component';
import { FFFocusRowDirective } from '@ff/focus/ff-focus-row.directive';
import { ffHotkeyMatches } from '@ff/input/ff-hotkeys';
import { FFInputService } from '@ff/input/ff-input.service';
import { FF_BUTTON_FEEDBACK } from '@ff/input/ff-tokens';
import type {
  FFGamepadAction,
  FFPromptLabel,
  FFSoundName,
} from '@ff/interfaces/ff-input';
import { HotkeysService } from '@ngneat/hotkeys';

@Component({
  // eslint-disable-next-line @angular-eslint/component-selector -- an attribute selector keeps native <button> semantics
  selector: 'button[ffButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFInputPromptComponent],
  host: {
    '(click)': 'onClick()',
    '(mouseenter)': 'onHover()',
    '[class.ff-disabled-tip]': '!!ffDisabledText()',
  },
  template: `
    @if (ffPadAction(); as action) {
      <ff-input-prompt
        [action]="action"
        [collapsed]="!!within() && !withinFocused()"
      />
    }
    <ng-content />
    @if (ffDisabledText()) {
      <span #disabledTarget class="ff-disabled-tip-target"></span>
    }
  `,
})
export class FFButtonComponent {
  private readonly host =
    inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  private readonly feedback = inject(FF_BUTTON_FEEDBACK, { optional: true });
  private readonly hotkeys = inject(HotkeysService);
  private readonly inputService = inject(FFInputService);
  private readonly row = inject(FFFocusRowDirective, { optional: true });

  public ffButton = input<FFSoundName | ''>('');
  public ffSoundOffset = input<number>(0);
  public ffHotkey = input<string>();
  public ffHotkeyPreventDefault = input<boolean>(true);
  public ffPadAction = input<FFGamepadAction>();
  public ffPadPriority = input<number>(0);
  public ffPadLabel = input<FFPromptLabel>();
  public ffPadEnabled = input<boolean>(true);
  // For per-row actions in a list: only the row holding controller focus answers the press.
  public ffPadWithin = input<HTMLElement>();
  // Why the button is disabled; shown as a tooltip only while it is.
  public ffDisabledText = input<string>();

  private readonly disabledTarget =
    viewChild<ElementRef<HTMLElement>>('disabledTarget');

  // Focus isn't reactive, so the row's focusin/focusout drive whether its glyph shows.
  protected withinFocused = signal(false);

  // Inside an ffFocusRow, the row is the scope unless one is given.
  protected within = computed(() => this.ffPadWithin() ?? this.row?.element);

  constructor() {
    ffBindDisabledTooltip(
      this.host,
      computed(() => this.disabledTarget()?.nativeElement),
      this.ffDisabledText,
    );

    effect((onCleanup) => {
      const within = this.within();
      if (!within) return;

      const sync = () =>
        this.withinFocused.set(within.contains(document.activeElement));
      // focusout fires before focus lands elsewhere, so check on the next frame.
      let frameId: number | undefined;
      const onFocusOut = () => {
        if (frameId !== undefined) cancelAnimationFrame(frameId);
        frameId = requestAnimationFrame(sync);
      };
      within.addEventListener('focusin', sync);
      within.addEventListener('focusout', onFocusOut);
      onCleanup(() => {
        if (frameId !== undefined) cancelAnimationFrame(frameId);
        within.removeEventListener('focusin', sync);
        within.removeEventListener('focusout', onFocusOut);
      });
    });

    effect((onCleanup) => {
      const keys = this.ffHotkey();
      if (!keys) return;

      const subscription = this.hotkeys
        .addShortcut({
          keys,
          global: true,
          preventDefault: this.ffHotkeyPreventDefault(),
        })
        // A duplicate shortcut emits null instead of erroring.
        .subscribe((event) => {
          if (event && ffHotkeyMatches(event, keys)) this.host.click();
        });
      onCleanup(() => subscription.unsubscribe());
    });

    effect((onCleanup) => {
      const action = this.ffPadAction();
      if (!action) return;

      const unregister = this.inputService.register(
        action,
        () => this.host.click(),
        {
          element: this.host,
          priority: this.ffPadPriority(),
          enabled: () =>
            this.ffPadEnabled() && !this.host.disabled && this.focusWithin(),
          label: () => this.padLabel(),
        },
      );
      onCleanup(unregister);
    });
  }

  protected onClick(): void {
    this.feedback?.click(this.ffButton(), this.ffSoundOffset());
  }

  protected onHover(): void {
    if (this.host.disabled) return;
    this.feedback?.hover(this.ffSoundOffset());
  }

  private focusWithin(): boolean {
    const within = this.within();
    return !within || within.contains(document.activeElement);
  }

  private padLabel(): string {
    const label = this.ffPadLabel();
    return typeof label === 'function' ? label() : (label ?? '');
  }
}
