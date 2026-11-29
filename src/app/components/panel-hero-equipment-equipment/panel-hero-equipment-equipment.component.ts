import { TPipe } from '@pipes/t.pipe';
import { EnumLabelPipe } from '@pipes/enum-label.pipe';
import { FFFocusOnChangeDirective } from '@ff/focus/ff-focus-on-change.directive';
import { ScrollingModule } from '@angular/cdk/scrolling';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { CardEquipmentItemComponent } from '@components/card-equipment-item/card-equipment-item.component';
import { FFSlotButtonContainerComponent } from '@ff/components/slot-button-container/slot-button-container.component';
import { SlotEquipmentComponent } from '@components/slot-equipment/slot-equipment.component';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { getEntry } from '@helpers/content/content';
import { characterEquipFromArmory } from '@helpers/hero/character-equipment';
import { characterUnequipToArmory } from '@helpers/hero/character-equipment.ui';
import {
  canEquipItem,
  canModifyEquipment,
  isSlotAvailableForJob,
} from '@helpers/item/equipment';
import { equipmentAvailableForSlot } from '@helpers/item/equipment.ui';
import { AnimationService } from '@services/animation.service';
import {
  EquipmentTypeToSlot,
  type Character,
  type EquipmentArmoryEntry,
  type EquipmentContent,
  type EquipmentItem,
  type EquipmentItemId,
  type EquipmentSlot,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

const PAPERDOLL_ROWS: EquipmentSlot[][] = [
  ['Helmet', 'Accessory'],
  ['Armor', 'Ring'],
  ['Weapon', 'Offhand'],
  ['Ammo', 'Artifact'],
];

@Component({
  selector: 'app-panel-hero-equipment-equipment',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    EnumLabelPipe,
    FFFocusOnChangeDirective,
    FFBlankSlateComponent,
    SlotEquipmentComponent,
    CardEquipmentItemComponent,
    ScrollingModule,
    FFSfxDirective,
    FFSlotButtonContainerComponent,
  ],
  host: {
    class: 'contents',
  },
  templateUrl: './panel-hero-equipment-equipment.component.html',
  styleUrl: './panel-hero-equipment-equipment.component.scss',
})
export class PanelHeroEquipmentEquipmentComponent {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private anim = inject(AnimationService);

  public character = input.required<Character>();

  public paperdollRows = PAPERDOLL_ROWS;

  public selectedSlot = signal<EquipmentSlot | undefined>(undefined);

  // Gear can't be swapped mid-fight; drives disabling the picker/unequip UI and the header warning icon.
  public equipmentModifiable = computed(() => canModifyEquipment());

  // Ineligible items are filtered out, not shown disabled. One entry per owned instance (not deduped) so distinct copies stay pickable.
  public pickerItems = computed<EquipmentArmoryEntry[]>(() => {
    const slot = this.selectedSlot();
    if (!slot) return [];

    const character = this.character();
    return sortBy(
      equipmentAvailableForSlot(slot).filter(
        (entry) =>
          canEquipItem(character, entry.content) &&
          EquipmentTypeToSlot[entry.content.type][0] === slot,
      ),
      [(item) => -item.content.levelRequirement, (item) => item.content.name],
    );
  });

  public selectedSlotContent = computed<EquipmentContent | undefined>(() => {
    const slot = this.selectedSlot();
    return slot ? this.equippedContentFor(slot) : undefined;
  });

  public isSlotVisible(slot: EquipmentSlot): boolean {
    return isSlotAvailableForJob(slot, this.character().jobId);
  }

  // Skips a paperdoll row entirely (not an empty gap) when none of its slots apply to this hero's class.
  public rowHasVisibleSlot(row: EquipmentSlot[]): boolean {
    return row.some((slot) => this.isSlotVisible(slot));
  }

  public equippedItemFor(slot: EquipmentSlot): EquipmentItem | undefined {
    return this.character().equipment[slot];
  }

  public equippedContentFor(slot: EquipmentSlot): EquipmentContent | undefined {
    const equipmentId = this.equippedItemFor(slot)?.equipmentId;
    return equipmentId ? getEntry<EquipmentContent>(equipmentId) : undefined;
  }

  public trackByItemId(
    _index: number,
    entry: EquipmentArmoryEntry,
  ): EquipmentItemId {
    return entry.item.id;
  }

  public selectSlot(slot: EquipmentSlot): void {
    this.selectedSlot.set(this.selectedSlot() === slot ? undefined : slot);
  }

  public equip(equipmentItemId: EquipmentItemId, sourceEl: HTMLElement): void {
    const slot = this.selectedSlot();
    if (
      !slot ||
      !characterEquipFromArmory(this.character().id, equipmentItemId)
    ) {
      return;
    }

    this.selectedSlot.set(undefined);

    const targetEl = this.host.nativeElement.querySelector(
      `[data-equip-slot="${slot}"]`,
    );
    if (targetEl) this.anim.flyTo(sourceEl, targetEl, 'pulse');
  }

  public unequip(slot = this.selectedSlot()): void {
    if (!slot) return;

    if (characterUnequipToArmory(this.character().id, slot)) {
      this.selectedSlot.set(undefined);
    }
  }
}
