import { ContentDescriptionPipe } from '@pipes/content-description.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import type { TemplateRef } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  viewChild,
} from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import type { AchievementContent } from '@interfaces';

@Component({
  selector: 'app-tooltip-achievement',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ContentDescriptionPipe, ContentNamePipe, FFAtlasImageComponent],
  host: { class: 'hidden' },
  template: `
    <ng-template #tooltipContent>
      @let a = achievement();
      <div class="flex flex-row gap-4 p-2 max-w-[400px]">
        <div class="w-[64px] h-[64px] min-w-[64px] min-h-[64px] shrink-0">
          <ff-atlas-image spritesheet="achievement" [assetName]="a.sprite" />
        </div>

        <div class="flex flex-col gap-2">
          <span class="type-entity-name">{{ a | contentName }}</span>
          <p>{{ a | contentDescription }}</p>
        </div>
      </div>
    </ng-template>
  `,
})
export class TooltipAchievementComponent {
  public achievement = input.required<AchievementContent>();

  public template = viewChild.required<TemplateRef<unknown>>('tooltipContent');
}
