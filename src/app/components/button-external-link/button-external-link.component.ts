import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '@components/icon/icon.component';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { TippyDirective } from '@ngneat/helipopper';

@Component({
  selector: 'app-button-external-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFButtonComponent, IconComponent, TippyDirective],
  template: `
    <button
      type="button"
      class="btn btn-sm"
      [class.btn-square]="!text()"
      [class]="buttonClass()"
      [tp]="label()"
      [attr.aria-label]="label()"
      (click)="open()"
      ffButton="ui-click"
    >
      {{ text() }}
      <app-icon name="tablerExternalLink" />
    </button>
  `,
})
export class ButtonExternalLinkComponent {
  public url = input.required<string>();
  public label = input.required<string>();
  public text = input<string>('');
  public buttonClass = input<string>('btn-neutral');

  open(): void {
    window.open(this.url(), '_blank', 'noopener');
  }
}
