import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { RowEquipmentSellValueComponent } from '@components/row-equipment-sell-value/row-equipment-sell-value.component';
import { RowInfusedMaterialsComponent } from '@components/row-infused-materials/row-infused-materials.component';
import { TooltipItemPreviewComponent } from '@components/tooltip-item-preview/tooltip-item-preview.component';
import {
  FFAtlasImageComponent,
  FFButtonComponent,
  ffGamepadOn,
  FFSlotIconBlankComponent,
  FFTileSelectedDirective,
  TippyDirective,
} from '@felfhenor/ui';
import { getEntry } from '@helpers/content/content';
import {
  defaultCombatStats,
  defaultStats,
  defaultTagResistances,
} from '@helpers/defaults';
import { enumLabel, t } from '@helpers/i18n/i18n';
import {
  equipmentItemBonusCombatStats,
  equipmentItemBonusResistances,
  equipmentItemBonusStats,
} from '@helpers/item/equipment-display';
import { equipmentItemSlotCount } from '@helpers/item/infusion';
import { itemPreviewDisplay } from '@helpers/item/item-preview';
import {
  type EquipmentContent,
  type EquipmentItem,
  type EquipmentSlot,
  EquipmentTypeToSlot,
} from '@interfaces';
import { EnumLabelPipe } from '@pipes/enum-label.pipe';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-slot-equipment',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    FFTileSelectedDirective,
    TPipe,
    EnumLabelPipe,
    FFAtlasImageComponent,
    FFSlotIconBlankComponent,
    RowEquipmentSellValueComponent,
    RowInfusedMaterialsComponent,
    TippyDirective,
    TooltipItemPreviewComponent,
  ],
  templateUrl: './slot-equipment.component.html',
  styleUrl: './slot-equipment.component.scss',
  host: { '(contextmenu)': 'requestUnequip($event)' },
})
export class SlotEquipmentComponent {
  public slot = input.required<EquipmentSlot>();
  public equippedItem = input<EquipmentItem>();
  public isSelected = input<boolean>(false);
  public showUnequipHint = input<boolean>(false);

  public slotClick = output<void>();
  public unequip = output<void>();

  public equippedContent = computed(() => {
    const equipmentId = this.equippedItem()?.equipmentId;
    if (!equipmentId) return undefined;

    return getEntry<EquipmentContent>(equipmentId);
  });

  public bonusStats = computed(() => {
    const item = this.equippedItem();
    return item ? equipmentItemBonusStats(item) : defaultStats();
  });

  public bonusResistances = computed(() => {
    const item = this.equippedItem();
    return item ? equipmentItemBonusResistances(item) : defaultTagResistances();
  });

  public bonusCombatStats = computed(() => {
    const item = this.equippedItem();
    return item ? equipmentItemBonusCombatStats(item) : defaultCombatStats();
  });

  public infusionSlotCount = computed(() => {
    const item = this.equippedItem();
    return item ? equipmentItemSlotCount(item) : 0;
  });

  public display = computed(() => {
    const content = this.equippedContent();
    if (content) {
      return itemPreviewDisplay('equipment', content, this.equippedItem());
    }

    return undefined;
  });

  public ariaLabel = computed(() => {
    const item = this.display()?.name;
    return item
      ? t('slotEquipment.slotAndItem', {
          slot: enumLabel('equipmentSlot', this.slot()),
          item,
        })
      : undefined;
  });

  // The paperdoll slots this piece of gear occupies (e.g. a two-handed
  // weapon occupies both Weapon + Offhand).
  public occupiedPaperdollSlots = computed<EquipmentSlot[]>(() => {
    const content = this.equippedContent();
    return content ? EquipmentTypeToSlot[content.type] : [];
  });

  public occupiedSlotLabels = computed(() =>
    this.occupiedPaperdollSlots()
      .map((slot) => enumLabel('equipmentSlot', slot))
      .join(' + '),
  );

  public isSecondarySlot = computed<boolean>(() => {
    const content = this.equippedContent();
    if (!content || EquipmentTypeToSlot[content.type].length <= 1) return false;

    return EquipmentTypeToSlot[content.type][0] !== this.slot();
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    ffGamepadOn('details', () => this.unequip.emit(), {
      element: host,
      enabled: () =>
        this.showUnequipHint() &&
        !!this.equippedItem() &&
        host.contains(document.activeElement),
      label: () => t('gamepad.unequip'),
    });
  }

  public requestUnequip(event: Event): void {
    event.preventDefault();
    this.unequip.emit();
  }
}
