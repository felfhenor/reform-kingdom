import { StatShorthand } from '@helpers/hero/stat-dimension';
import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import type { SkillStatBonusDisplay } from '@interfaces';

// Shared by the equipment tooltip and the infusion screen.
@Component({
  selector: 'app-row-skill-stat-bonuses',
  host: { class: 'flex flex-col gap-2' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFSlotIconBlankComponent, FFAtlasImageComponent, DecimalPipe],
  templateUrl: './row-skill-stat-bonuses.component.html',
})
export class RowSkillStatBonusesComponent {
  public bonuses = input<SkillStatBonusDisplay[]>();

  public statShorthand = StatShorthand;
}
