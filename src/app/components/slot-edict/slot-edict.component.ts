import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { TooltipEdictComponent } from '@components/tooltip-edict/tooltip-edict.component';
import {
  FFAtlasImageComponent,
  FFButtonComponent,
  TippyDirective,
} from '@felfhenor/ui';
import { edictShortName } from '@helpers/edict/edict.ui';
import type { EdictContent } from '@interfaces';
import { ContentNamePipe } from '@pipes/content-name.pipe';

@Component({
  selector: 'app-slot-edict',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    ContentNamePipe,
    FFAtlasImageComponent,
    NgTemplateOutlet,
    TippyDirective,
    TooltipEdictComponent,
  ],
  template: `
    @let e = edict();
    <app-tooltip-edict
      #tooltip
      [edict]="e"
      [blocked]="blocked()"
      [cleared]="cleared()"
    />

    <ng-template #tile>
      <span
        class="h-[64px] w-[64px] flex justify-center items-center bg-gray-400"
        [class.node-outline]="!picked() && !cleared() && !blocked()"
        [class.ring-2]="picked()"
        [class.ring-primary]="picked()"
        [class.node-cleared]="!picked() && cleared()"
        [class.node-excluded]="blocked()"
      >
        <ff-atlas-image spritesheet="edict" [assetName]="e.sprite" />
      </span>

      @if (showName()) {
        <span class="text-xs leading-tight text-center w-full">
          {{ shortName() }}
        </span>
      }
    </ng-template>

    @if (interactive()) {
      <button
        type="button"
        class="flex flex-col items-center gap-2 p-2 w-[96px] text-center"
        [class.cursor-pointer]="!blocked()"
        [class.cursor-not-allowed]="blocked()"
        [attr.aria-disabled]="blocked()"
        [attr.aria-pressed]="picked()"
        [attr.aria-label]="e | contentName"
        [ffTooltip]="tooltip.template()"
        (click)="toggled.emit()"
        [ffButton]="blocked() ? 'ui-error' : 'ui-click'"
      >
        <ng-container [ngTemplateOutlet]="tile" />
      </button>
    } @else {
      <span
        class="flex flex-col items-center gap-2 w-[72px]"
        [tp]="tooltip.template()"
      >
        <ng-container [ngTemplateOutlet]="tile" />
      </span>
    }
  `,
})
export class SlotEdictComponent {
  public edict = input.required<EdictContent>();
  public showName = input<boolean>(true);
  public picked = input(false);
  public blocked = input(false);
  public cleared = input(false);
  public interactive = input(false);

  public toggled = output<void>();

  public shortName = computed(() => edictShortName(this.edict()));
}
