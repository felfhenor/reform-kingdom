import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { DecimalPipe, formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
} from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { TooltipRecipePreviewComponent } from '@components/tooltip-recipe-preview/tooltip-recipe-preview.component';
import {
  townCraftQueueRows,
  townTradeskillLevelRows,
} from '@helpers/town/crafting/town-craft-display.ui';
import { townCraftQueueSize } from '@helpers/town/crafting/town-craft-queue-size';
import type {
  TownContent,
  TownCraftQueueRow,
  TownTradeskillLevelRow,
} from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { FFAllowFocusDirective } from '@ff/focus/ff-allow-focus.directive';
import { FFCardSectionComponent } from '@ff/components/card-section/card-section.component';
import { FFBadgeCountComponent } from '@ff/components/badge-count/badge-count.component';

@Component({
  selector: 'app-panel-town-crafting',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFBadgeCountComponent,
    FFCardSectionComponent,
    FFAllowFocusDirective,
    TPipe,
    ContentNamePipe,
    FFAtlasImageComponent,
    DecimalPipe,
    FFIconComponent,
    FFSlotIconBlankComponent,
    TippyDirective,
    SlotRarityOutlineComponent,
    TooltipRecipePreviewComponent,
  ],
  host: { class: 'flex flex-col gap-4' },
  templateUrl: './panel-town-crafting.component.html',
})
export class PanelTownCraftingComponent {
  private locale = inject(LOCALE_ID);

  public town = input.required<TownContent>();

  public tradeskillLevelRows = computed<TownTradeskillLevelRow[]>(() =>
    townTradeskillLevelRows(this.town().id),
  );

  public craftQueueRows = computed<TownCraftQueueRow[]>(() =>
    townCraftQueueRows(this.town().id),
  );

  // Fixed length so the grid always shows every slot up to the reputation-scaled max, not just the filled ones.
  public craftQueueSlots = computed<undefined[]>(() =>
    new Array(townCraftQueueSize(this.town())).fill(undefined),
  );

  public tradeskillTooltip(row: TownTradeskillLevelRow): string {
    const params = {
      name: row.name,
      reduction: formatNumber(row.level, this.locale),
    };
    return row.isSpecialty
      ? t('panelTownCrafting.craftingTimeForMatchingSpecialty', params)
      : t('panelTownCrafting.craftingTimeForMatching', params);
  }
}
