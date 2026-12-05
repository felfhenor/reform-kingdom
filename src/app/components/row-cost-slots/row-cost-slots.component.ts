import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { SlotRequirementComponent } from '@components/slot-requirement/slot-requirement.component';
import { getEntry } from '@helpers/content/content';
import { getMaterialQuantity } from '@helpers/item/materials';
import type { CostItem, ItemContent } from '@interfaces';

@Component({
  selector: 'app-row-cost-slots',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SlotRequirementComponent],
  template: `
    @for (slot of slots(); track slot.itemId) {
      <app-slot-requirement
        [content]="slot.content"
        spritesheet="item"
        [owned]="slot.owned"
        [quantity]="slot.required"
        [tooltip]="''"
        [detailed]="true"
      />
    }
  `,
  host: { class: 'flex gap-1 shrink-0' },
})
export class RowCostSlotsComponent {
  public costs = input.required<CostItem[]>();

  public slots = computed(() =>
    this.costs().map((cost) => ({
      itemId: cost.itemId,
      content: getEntry<ItemContent>(cost.itemId),
      owned: getMaterialQuantity(cost.itemId),
      required: cost.required,
    })),
  );
}
