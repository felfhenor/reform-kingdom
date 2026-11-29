import { TPipe } from '@pipes/t.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { DetailItemPreviewComponent } from '@components/detail-item-preview/detail-item-preview.component';
import { RowEquipmentSellValueComponent } from '@components/row-equipment-sell-value/row-equipment-sell-value.component';
import { RowGatherYieldBonusesComponent } from '@components/row-gather-yield-bonuses/row-gather-yield-bonuses.component';
import { RowInfusedMaterialsComponent } from '@components/row-infused-materials/row-infused-materials.component';
import { RowSkillStatBonusesComponent } from '@components/row-skill-stat-bonuses/row-skill-stat-bonuses.component';
import { RowStatSummaryComponent } from '@components/row-stat-summary/row-stat-summary.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { FFListRowDirective } from '@ff/controls/ff-list-row.directive';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { equipmentItemSlotCount } from '@helpers/item/infusion';
import { itemPreviewDisplay } from '@helpers/item/item-preview';
import {
  itemPreviewTotalCombatStats,
  itemPreviewTotalElementalBoons,
  itemPreviewTotalElementalResistances,
  itemPreviewTotalMonsterTypeDamage,
  itemPreviewTotalResistances,
  itemPreviewTotalStats,
} from '@helpers/item/item-preview.ui';
import type {
  EquipmentContent,
  EquipmentItem,
  ItemPreviewDisplay,
} from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';

@Component({
  selector: 'app-card-equipment-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    SlotRarityOutlineComponent,
    RowEquipmentSellValueComponent,
    RowInfusedMaterialsComponent,
    RowStatSummaryComponent,
    RowGatherYieldBonusesComponent,
    RowSkillStatBonusesComponent,
    DetailItemPreviewComponent,
    TippyDirective,
    FFListRowDirective,
    FFSfxDirective,
  ],
  templateUrl: './card-equipment-item.component.html',
  styleUrl: './card-equipment-item.component.scss',
})
export class CardEquipmentItemComponent {
  public equipment = input.required<EquipmentContent>();
  public equipmentItem = input.required<EquipmentItem>();
  // Undefined (empty slot) falls back to a single-column tooltip, no comparison.
  public equippedContent = input<EquipmentContent>();
  public equippedItem = input<EquipmentItem>();
  public disabled = input<boolean>(false);

  // Emits the item's icon so the parent can fly it into the slot it was equipped to.
  public equip = output<HTMLElement>();

  private icon = viewChild.required(SlotRarityOutlineComponent, {
    read: ElementRef<HTMLElement>,
  });

  public display = computed<ItemPreviewDisplay>(() =>
    itemPreviewDisplay('equipment', this.equipment(), this.equipmentItem()),
  );

  public equippedDisplay = computed<ItemPreviewDisplay | undefined>(() => {
    const content = this.equippedContent();
    if (!content) return undefined;

    return itemPreviewDisplay('equipment', content, this.equippedItem());
  });

  // This item's comparison baseline is the equipped item's totals, and vice versa.
  public thisItemComparisonStats = computed(() => {
    const equipped = this.equippedDisplay();
    return equipped ? itemPreviewTotalStats(equipped) : undefined;
  });

  public thisItemComparisonResistances = computed(() => {
    const equipped = this.equippedDisplay();
    return equipped ? itemPreviewTotalResistances(equipped) : undefined;
  });

  public thisItemComparisonCombatStats = computed(() => {
    const equipped = this.equippedDisplay();
    return equipped ? itemPreviewTotalCombatStats(equipped) : undefined;
  });

  public thisItemComparisonMonsterTypeDamage = computed(() => {
    const equipped = this.equippedDisplay();
    return equipped ? itemPreviewTotalMonsterTypeDamage(equipped) : undefined;
  });

  public thisItemComparisonElementalResistances = computed(() => {
    const equipped = this.equippedDisplay();
    return equipped
      ? itemPreviewTotalElementalResistances(equipped)
      : undefined;
  });

  public thisItemComparisonElementalBoons = computed(() => {
    const equipped = this.equippedDisplay();
    return equipped ? itemPreviewTotalElementalBoons(equipped) : undefined;
  });

  public equippedComparisonStats = computed(() =>
    this.equippedDisplay() ? itemPreviewTotalStats(this.display()) : undefined,
  );

  public equippedComparisonResistances = computed(() =>
    this.equippedDisplay()
      ? itemPreviewTotalResistances(this.display())
      : undefined,
  );

  public equippedComparisonCombatStats = computed(() =>
    this.equippedDisplay()
      ? itemPreviewTotalCombatStats(this.display())
      : undefined,
  );

  public equippedComparisonMonsterTypeDamage = computed(() =>
    this.equippedDisplay()
      ? itemPreviewTotalMonsterTypeDamage(this.display())
      : undefined,
  );

  public equippedComparisonElementalResistances = computed(() =>
    this.equippedDisplay()
      ? itemPreviewTotalElementalResistances(this.display())
      : undefined,
  );

  public equippedComparisonElementalBoons = computed(() =>
    this.equippedDisplay()
      ? itemPreviewTotalElementalBoons(this.display())
      : undefined,
  );

  public infusionSlotCount = computed(() =>
    equipmentItemSlotCount(this.equipmentItem()),
  );

  public equippedInfusionSlotCount = computed(() => {
    const item = this.equippedItem();
    return item ? equipmentItemSlotCount(item) : 0;
  });

  public emitEquip(): void {
    this.equip.emit(this.icon().nativeElement);
  }
}
