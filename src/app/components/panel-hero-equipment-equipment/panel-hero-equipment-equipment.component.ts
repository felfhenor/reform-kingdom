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
import { CardEquipmentItemComponent } from '@components/card-equipment-item/card-equipment-item.component';
import { SlotEquipmentComponent } from '@components/slot-equipment/slot-equipment.component';
import {
  FFBlankSlateComponent,
  FFButtonComponent,
  FFFocusOnChangeDirective,
  FFKeyboardDirective,
  TippyDirective,
} from '@felfhenor/ui';
import { getEntry } from '@helpers/content/content';
import { characterEquipFromArmory } from '@helpers/hero/character-equipment';
import { characterUnequipToArmory } from '@helpers/hero/character-equipment.ui';
import {
  canEquipItem,
  canModifyEquipment,
  isSlotAvailableForJob,
} from '@helpers/item/equipment';
import { equipmentAvailableForSlot } from '@helpers/item/equipment.ui';
import { filterArmoryEntries } from '@helpers/kingdom/armory.ui';
import {
  type Character,
  type EquipmentArmoryEntry,
  type EquipmentContent,
  type EquipmentItem,
  type EquipmentItemId,
  type EquipmentSlot,
  EquipmentTypeToSlot,
} from '@interfaces';
import { EnumLabelPipe } from '@pipes/enum-label.pipe';
import { TPipe } from '@pipes/t.pipe';
import { TPluralPipe } from '@pipes/t-plural.pipe';
import { AnimationService } from '@services/animation.service';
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
    TPluralPipe,
    EnumLabelPipe,
    FFFocusOnChangeDirective,
    FFKeyboardDirective,
    FFBlankSlateComponent,
    SlotEquipmentComponent,
    CardEquipmentItemComponent,
    ScrollingModule,
    FFButtonComponent,
    TippyDirective,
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
  public searchText = signal('');

  // Gear can't be swapped mid-fight; drives disabling the picker/unequip UI and the header warning icon.
  public equipmentModifiable = computed(() => canModifyEquipment());

  public slotEntries = computed<EquipmentArmoryEntry[]>(() => {
    const slot = this.selectedSlot();
    if (!slot) return [];

    return equipmentAvailableForSlot(slot).filter(
      (entry) => EquipmentTypeToSlot[entry.content.type][0] === slot,
    );
  });

  // Ineligible items are filtered out, not shown disabled. One entry per owned instance (not deduped) so distinct copies stay pickable.
  public slotItems = computed<EquipmentArmoryEntry[]>(() => {
    const character = this.character();
    return sortBy(
      this.slotEntries().filter((entry) =>
        canEquipItem(character, entry.content),
      ),
      [(item) => -item.content.levelRequirement, (item) => item.content.name],
    );
  });

  public hiddenItemCount = computed(
    () => this.slotEntries().length - this.slotItems().length,
  );

  public pickerItems = computed(() =>
    filterArmoryEntries(this.slotItems(), this.searchText()),
  );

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
    this.searchText.set('');
  }

  public onSearchInput(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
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
