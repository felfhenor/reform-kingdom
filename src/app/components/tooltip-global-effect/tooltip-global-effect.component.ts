import type { TemplateRef } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  viewChild,
} from '@angular/core';
import { globalEffectDescription } from '@helpers/hero/global-effect-state';
import { globalEffectExtendedDescription } from '@helpers/hero/global-effect-state.ui';
import { contentDescription } from '@helpers/i18n/i18n-content';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import type { GlobalEffect, GlobalEffectContent } from '@interfaces';

@Component({
  selector: 'app-tooltip-global-effect',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ContentNamePipe],
  host: { class: 'hidden' },
  template: `
    <ng-template #tooltipContent>
      @let e = effect();
      <div class="p-2 max-w-[400px]">
        <div class="type-entity-name mb-2">{{ e | contentName }}</div>

        <p>{{ description() ?? effectDescription(e) }}</p>

        @if (extendedDescription(e); as extended) {
          <p class="type-meta mt-2">{{ extended }}</p>
        }
      </div>
    </ng-template>
  `,
})
export class TooltipGlobalEffectComponent {
  public effect = input.required<
    GlobalEffectContent &
      Pick<Partial<GlobalEffect>, 'extendedDescription' | 'showEffects'>
  >();
  // Overrides the stored description with live text (e.g. Auto Mode's status).
  public description = input<string>();

  public template = viewChild.required<TemplateRef<unknown>>('tooltipContent');

  public extendedDescription = globalEffectExtendedDescription;

  public effectDescription(effect: GlobalEffectContent): string {
    return globalEffectDescription({
      description: contentDescription(effect),
      effects: effect.effects,
    });
  }
}
