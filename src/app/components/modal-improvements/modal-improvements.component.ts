import { contentName } from '@helpers/i18n/i18n-content';
import { NodeNamePipe } from '@pipes/node-name.pipe';
import { TPipe } from '@pipes/t.pipe';
import { DecimalPipe, formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  LOCALE_ID,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { ButtonTravelHereComponent } from '@components/button-travel-here/button-travel-here.component';
import { FFModalComponent } from '@ff/components/modal/modal.component';
import { SlotRequirementComponent } from '@components/slot-requirement/slot-requirement.component';
import { SpriteNodeComponent } from '@components/sprite-node/sprite-node.component';
import { FFListReflowDirective } from '@ff/motion/ff-list-reflow.directive';
import { getEntry } from '@helpers/content/content';
import { ffModalIsOpen } from '@ff/modal/ff-modal-stack';
import { getMaterialQuantity } from '@helpers/item/materials';
import { worldNodeImprovementRows } from '@helpers/world-node/world-node-improvement.ui';
import type { CostItem, ItemContent } from '@interfaces';

@Component({
  selector: 'app-modal-improvements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NodeNamePipe,
    TPipe,
    FFBlankSlateComponent,
    ButtonTravelHereComponent,
    DecimalPipe,
    FFListReflowDirective,
    FFModalComponent,
    SlotRequirementComponent,
    SpriteNodeComponent,
  ],
  templateUrl: './modal-improvements.component.html',
})
export class ModalImprovementsComponent {
  private locale = inject(LOCALE_ID);

  // Always mounted, so skip per-row pathing while closed.
  public rows = computed(() =>
    ffModalIsOpen('improvements') ? worldNodeImprovementRows() : [],
  );

  public costContent(cost: CostItem): ItemContent | undefined {
    return getEntry<ItemContent>(cost.itemId);
  }

  public costOwned(cost: CostItem): number {
    return getMaterialQuantity(cost.itemId);
  }

  public costTooltip(cost: CostItem): string {
    const content = this.costContent(cost);
    const name = content ? contentName(content) : '???';
    const owned = formatNumber(this.costOwned(cost), this.locale);
    const quantity = formatNumber(cost.required, this.locale);
    return `${name} (${owned}/${quantity})`;
  }
}
