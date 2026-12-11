import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import {
  FF_GAMEPAD_PRIORITY,
  FFButtonComponent,
  ffGamepadOn,
  FFIconComponent,
  FFInputService,
  FFKeybindSuffixPipe,
} from '@felfhenor/ui';
import { kingdomSubviewClear } from '@helpers/engine/ui';
import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-button-kingdom-back',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, FFButtonComponent, FFIconComponent, FFKeybindSuffixPipe],
  template: `
    <button
      class="btn btn-sm btn-neutral btn-outline text-neutral-content"
      [class.hidden]="isGamepadMode()"
      [ffTooltip]="
        ('buttonKingdomBack.goBack' | t) + ('subpageBack' | ffKeybindSuffix)
      "
      [attr.aria-label]="'buttonKingdomBack.goBack' | t"
      (click)="back()"
      ffButton="ui-error"
      ffKeybind="subpageBack"
    >
      <ff-icon name="tablerArrowLeft" class="text-lg" />
    </button>
  `,
})
export class ButtonKingdomBackComponent {
  private readonly ffInput = inject(FFInputService);

  // Subviews outside the Kingdom tab (e.g. the Heroes regalia page) pass their own exit.
  public onBack = input<() => void>(kingdomSubviewClear);

  protected isGamepadMode = computed(() => this.ffInput.mode() === 'gamepad');

  constructor() {
    // Bound to the host, which stays visible while the button itself is hidden in controller mode.
    ffGamepadOn('back', () => this.back(), {
      priority: FF_GAMEPAD_PRIORITY.page,
      element: inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
      label: () => t('gamepad.back'),
    });
  }

  public back(): void {
    this.onBack()();
  }
}
