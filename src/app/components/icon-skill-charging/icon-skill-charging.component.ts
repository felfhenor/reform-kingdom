import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TooltipSkillPreviewComponent } from '@components/tooltip-skill-preview/tooltip-skill-preview.component';
import { FFAtlasImageComponent, TippyDirective } from '@felfhenor/ui';
import type { ChargingSkillPreview } from '@interfaces';
import { TPluralPipe } from '@pipes/t-plural.pipe';

@Component({
  selector: 'app-icon-skill-charging',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPluralPipe,
    DecimalPipe,
    FFAtlasImageComponent,
    TippyDirective,
    TooltipSkillPreviewComponent,
  ],
  templateUrl: './icon-skill-charging.component.html',
  host: { class: 'block' },
})
export class IconSkillChargingComponent {
  public charging = input.required<ChargingSkillPreview>();
}
