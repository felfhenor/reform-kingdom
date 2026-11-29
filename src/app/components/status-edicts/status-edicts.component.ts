import { ContentNamePipe } from '@pipes/content-name.pipe';
import { TPipe } from '@pipes/t.pipe';
import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { IconKingdomComponent } from '@components/icon-kingdom/icon-kingdom.component';
import { edictsActive, edictsFragmentTotal } from '@helpers/edict/edict';
import { TippyDirective } from '@ngneat/helipopper';
import { AnimationService } from '@services/animation.service';
import { FFAllowFocusDirective } from '@ff/focus/ff-allow-focus.directive';

@Component({
  selector: 'app-status-edicts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFAllowFocusDirective,
    TPipe,
    ContentNamePipe,
    IconKingdomComponent,
    FFAtlasImageComponent,
    TippyDirective,
  ],
  template: `
    @let edicts = activeEdicts();
    @if (edicts.length > 0) {
      <ng-template #edictsTooltip>
        <div class="p-2 max-w-[400px] select-none">
          <div class="flex justify-between items-center gap-4 mb-2">
            <span class="type-entity-name">
              {{ 'statusEdicts.edicts' | t }}
            </span>
          </div>

          <div class="flex flex-col gap-2">
            @for (edict of edicts; track edict.id) {
              <div class="flex items-center gap-2">
                <ff-atlas-image
                  class="zoom-inline shrink-0"
                  spritesheet="edict"
                  [assetName]="edict.sprite"
                />

                {{ edict | contentName }}
              </div>
            }
          </div>
        </div>
      </ng-template>

      <div
        ffAllowFocus
        class="w-16 h-16 ms-4 mt-4 flex items-center justify-center border border-current select-none"
        [tp]="edictsTooltip"
        [tpPlacement]="'bottom'"
        [attr.aria-label]="'statusEdicts.edicts' | t"
        (animate.enter)="onEnter($event)"
      >
        <app-icon-kingdom name="edicts" />
      </div>
    }
  `,
})
export class StatusEdictsComponent {
  private anim = inject(AnimationService);

  public activeEdicts = computed(() => edictsActive());
  public fragmentTotal = computed(() =>
    edictsFragmentTotal(this.activeEdicts()),
  );

  public onEnter(event: AnimationCallbackEvent): void {
    this.anim.popIn(event.target);
  }
}
