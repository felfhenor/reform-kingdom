import { formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  LOCALE_ID,
  signal,
  viewChild,
} from '@angular/core';
import { CurrencyCostComponent } from '@components/currency-cost/currency-cost';
import { DetailItemPreviewComponent } from '@components/detail-item-preview/detail-item-preview.component';
import { RowCurrencyCostComponent } from '@components/row-currency-cost/row-currency-cost.component';
import { RowGatherYieldBonusesComponent } from '@components/row-gather-yield-bonuses/row-gather-yield-bonuses.component';
import { RowInfusedMaterialsComponent } from '@components/row-infused-materials/row-infused-materials.component';
import { RowSkillStatBonusesComponent } from '@components/row-skill-stat-bonuses/row-skill-stat-bonuses.component';
import { RowStatSummaryComponent } from '@components/row-stat-summary/row-stat-summary.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import {
  FFBlankSlateComponent,
  FFButtonComponent,
  FFFocusOnChangeDirective,
  FFKeyboardDirective,
  FFListReflowDirective,
  FFListRowDirective,
  FFTeleportToDirective,
} from '@felfhenor/ui';
import { getEntry } from '@helpers/content/content';
import { equipmentInfuse } from '@helpers/hero/character-equipment';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { isInfusionMaterial } from '@helpers/item/equipment-bonus';
import {
  canInfuseEquipmentItem,
  equipmentItemSlotCount,
  infusionMaterialCost,
} from '@helpers/item/infusion';
import { filterInfusionMaterials } from '@helpers/item/infusion.ui';
import {
  resolveGatherYieldBonusDisplay,
  resolveSkillStatBonusDisplay,
} from '@helpers/item/item-preview';
import { goldCoinId } from '@helpers/item/materials';
import { getStorageMaterials } from '@helpers/kingdom/storage.ui';
import type {
  EquipmentItem,
  EquipmentItemId,
  ItemContent,
  ItemId,
  ItemPreviewDisplay,
  StorageMaterialEntry,
} from '@interfaces';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { TPipe } from '@pipes/t.pipe';
import { AnimationService } from '@services/animation.service';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';

@Component({
  selector: 'app-panel-kingdom-workshop-infuse',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    ContentNamePipe,
    FFKeyboardDirective,
    FFFocusOnChangeDirective,
    FFBlankSlateComponent,
    FFListReflowDirective,
    CurrencyCostComponent,
    RowInfusedMaterialsComponent,
    DetailItemPreviewComponent,
    RowStatSummaryComponent,
    RowGatherYieldBonusesComponent,
    RowSkillStatBonusesComponent,
    SweetAlert2Module,
    SlotRarityOutlineComponent,
    FFListRowDirective,
    FFButtonComponent,
    FFTeleportToDirective,
    RowCurrencyCostComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './panel-kingdom-workshop-infuse.component.html',
})
export class PanelKingdomWorkshopInfuseComponent {
  private anim = inject(AnimationService);
  private locale = inject(LOCALE_ID);

  public item = input.required<EquipmentItem>();
  public display = input.required<ItemPreviewDisplay>();
  public modifiable = input.required<boolean>();
  public actionOutlet = input.required<string>();

  private materialsRowEl = viewChild(RowInfusedMaterialsComponent, {
    read: ElementRef,
  });

  private infuseSwal = viewChild<SwalComponent>('infuseSwal');

  public goldCoinItemId = goldCoinId();

  public selectedInfusion = signal<StorageMaterialEntry | undefined>(undefined);
  private pendingMaterialId = signal<ItemId | undefined>(undefined);
  private pendingSourceEl?: HTMLElement;

  public selectedSlotIndex = linkedSignal<EquipmentItemId, number | undefined>({
    source: () => this.item().id,
    computation: () => undefined,
  });

  public slotCount = computed(() => equipmentItemSlotCount(this.item()));

  public infusionMaterials = computed<StorageMaterialEntry[]>(() =>
    getStorageMaterials().filter((entry) => isInfusionMaterial(entry.item)),
  );

  public searchText = linkedSignal<EquipmentItemId, string>({
    source: () => this.item().id,
    computation: () => '',
  });

  public filteredInfusionMaterials = computed(() =>
    filterInfusionMaterials(this.infusionMaterials(), this.searchText()),
  );

  // Hidden by the search = not actionable, so shift-click can't infuse something off-screen.
  public visibleSelectedInfusion = computed(() => {
    const selectedId = this.selectedInfusion()?.item.id;
    return this.filteredInfusionMaterials().find(
      (entry) => entry.item.id === selectedId,
    );
  });

  public selectedInfusionCost = computed(() => {
    const selected = this.visibleSelectedInfusion();

    if (!selected) return [];

    return [
      { itemId: goldCoinId(), required: this.materialCost(selected.item.id) },
    ];
  });

  public infuseBlocked = computed(() => {
    if (!this.modifiable())
      return t('panelKingdomWorkshopInfuse.equippedGearCannotBe');
    if (this.slotCount() === 0)
      return t('panelKingdomWorkshopInfuse.thisItemHasNo');
    if (this.selectedSlotIndex() === undefined)
      return t('panelKingdomWorkshopInfuse.noSlotSelected');

    const selected = this.visibleSelectedInfusion();
    if (!selected) return t('panelKingdomWorkshopInfuse.noMaterialSelected');
    return this.canAffordMaterial(selected.item.id)
      ? undefined
      : t('slotCommission.notEnoughGold');
  });

  public onSearchInput(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }

  public materialCost(itemId: ItemId): number {
    return infusionMaterialCost(itemId);
  }

  public materialSkillStatBonuses(material: ItemContent) {
    return resolveSkillStatBonusDisplay(
      material.infusionSkillStatBonuses ?? [],
    );
  }

  // Raw, uncombined - just this one material's own infusion grant, same treatment as its infusionStats/infusionDebuffResistances/infusionCombatStats above.
  public materialGatherYieldBonuses(material: ItemContent) {
    return resolveGatherYieldBonusDisplay(
      material.infusionGatherYieldBonuses ?? [],
    );
  }

  // Never disabled for "slot already infused" - overwriting is allowed.
  // Only disabled when the player can't actually afford/supply it.
  public canAffordMaterial(itemId: ItemId): boolean {
    const slotIndex = this.selectedSlotIndex();
    if (slotIndex === undefined) return false;

    return canInfuseEquipmentItem(this.item(), slotIndex, itemId);
  }

  public selectSlot(slotIndex: number): void {
    this.selectedSlotIndex.set(slotIndex);
  }

  private isOverwritingSelectedSlot(): boolean {
    const slotIndex = this.selectedSlotIndex();
    if (slotIndex === undefined) return false;

    return !!this.item().infusedItemIds[slotIndex];
  }

  private buildInfuseConfirmText(materialItemId: ItemId): string {
    const material = getEntry<ItemContent>(materialItemId);
    const cost = this.materialCost(materialItemId);
    const base = t('panelKingdomWorkshopInfuse.infuseForCost', {
      material: material
        ? contentName(material)
        : t('panelKingdomWorkshopInfuse.thisMaterial'),
      cost: formatNumber(cost, this.locale),
    });

    return this.isOverwritingSelectedSlot()
      ? t('panelKingdomWorkshopInfuse.thisSlotIsAlready', { base })
      : base;
  }

  public requestInfuse(
    entry: StorageMaterialEntry | undefined,
    event: Event,
    skipConfirm = false,
  ): void {
    if (!entry) return;

    const materialItemId = entry.item.id;
    this.pendingMaterialId.set(materialItemId);
    this.pendingSourceEl =
      (event.currentTarget as HTMLElement).querySelector('img') ?? undefined;
    if (skipConfirm) {
      this.confirmInfuse();
      return;
    }

    const swal = this.infuseSwal();
    if (!swal) return;

    // `swalOptions` is a plain setter, unlike `[text]` which needs an Angular flush - too late for a synchronous `.fire()` right after.
    swal.swalOptions = { text: this.buildInfuseConfirmText(materialItemId) };
    void swal.fire();
  }

  public confirmInfuse(): void {
    const slotIndex = this.selectedSlotIndex();
    const materialItemId = this.pendingMaterialId();
    if (slotIndex === undefined || !materialItemId) return;

    const sourceEl = this.pendingSourceEl;
    const targetEl = this.materialsRowEl()?.nativeElement.querySelector(
      `[data-slot-index="${slotIndex}"]`,
    );

    equipmentInfuse(this.item().id, slotIndex, materialItemId);
    this.pendingMaterialId.set(undefined);
    this.pendingSourceEl = undefined;

    if (sourceEl && targetEl) {
      this.anim.flyTo(sourceEl, targetEl);
    }
  }
}
