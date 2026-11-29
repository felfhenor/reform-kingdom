import { FFTabDirective } from '@ff/controls/ff-tab.directive';
import { FFTabsDirective } from '@ff/controls/ff-tabs.directive';
import { FFButtonComponent } from '@ff/components/button/button.component';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  linkedSignal,
  signal,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { FFCardPageComponent } from '@ff/components/card-page/card-page.component';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { PanelEquipmentPickerComponent } from '@components/panel-equipment-picker/panel-equipment-picker.component';
import { PanelKingdomWorkshopInfuseComponent } from '@components/panel-kingdom-workshop-infuse/panel-kingdom-workshop-infuse.component';
import { PanelKingdomWorkshopReforgeComponent } from '@components/panel-kingdom-workshop-reforge/panel-kingdom-workshop-reforge.component';
import { RowInfusedMaterialsComponent } from '@components/row-infused-materials/row-infused-materials.component';
import { FFTeleportOutletDirective } from '@ff/portal/ff-teleport-outlet.directive';
import { FFSpotlightTargetDirective } from '@ff/spotlight/ff-spotlight-target.directive';
import { FFTriggerTabsDirective } from '@ff/focus/ff-trigger-tabs.directive';
import { ownedEquipmentItem } from '@helpers/hero/character-equipment.ui';
import { t } from '@helpers/i18n/i18n';
import { canModifyEquipment } from '@helpers/item/equipment';
import {
  equipmentItemSlotCount,
  isInfusionUnlocked,
} from '@helpers/item/infusion';
import { equipmentItemPreviewDisplay } from '@helpers/item/item-preview.ui';
import { isReforgeUnlocked } from '@helpers/item/reforge';
import { isEquipmentItemReforgeable } from '@helpers/item/reforge.ui';
import type {
  EquipmentArmoryEntry,
  EquipmentItem,
  EquipmentItemId,
  EquipmentPickerSource,
  WorkshopTabOption,
} from '@interfaces';
import { TPluralPipe } from '@pipes/t-plural.pipe';
import { TPipe } from '@pipes/t.pipe';

const WORKSHOP_TABS: WorkshopTabOption[] = [
  {
    id: 'infuse',
    get label() {
      return t('playKingdomWorkshop.infuse');
    },
    icon: 'gameMagicPotion',
    tutorialTarget: 'kingdom-workshop-tab-infuse',
    isUnlocked: isInfusionUnlocked,
    canModify: (item) => equipmentItemSlotCount(item) > 0,
  },
  {
    id: 'reforge',
    get label() {
      return t('playKingdomWorkshop.reforge');
    },
    icon: 'gameAnvilImpact',
    tutorialTarget: 'kingdom-workshop-tab-reforge',
    isUnlocked: isReforgeUnlocked,
    canModify: isEquipmentItemReforgeable,
  },
];

@Component({
  selector: 'app-play-kingdom-workshop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFTabsDirective,
    FFTabDirective,
    FFButtonComponent,
    TPipe,
    TPluralPipe,
    FFTriggerTabsDirective,
    FFBlankSlateComponent,
    ButtonKingdomBackComponent,
    FFCardPageComponent,
    PanelEquipmentPickerComponent,
    PanelKingdomWorkshopInfuseComponent,
    PanelKingdomWorkshopReforgeComponent,
    RowInfusedMaterialsComponent,
    FFTeleportOutletDirective,
    FFSpotlightTargetDirective,
    FFIconComponent,
  ],
  templateUrl: './play-kingdom-workshop.component.html',
})
export class PlayKingdomWorkshopComponent {
  public readonly actionOutlet = 'kingdom-workshop-action';

  public selectedSource = signal<EquipmentPickerSource | undefined>(undefined);
  public selectedEquipmentItemId = signal<EquipmentItemId | undefined>(
    undefined,
  );

  public tabs = computed(() => WORKSHOP_TABS.filter((tab) => tab.isUnlocked()));

  // Falls back to the first unlocked tab, since either feature can unlock first.
  public activeTab = linkedSignal<
    WorkshopTabOption[],
    WorkshopTabOption | undefined
  >({
    source: this.tabs,
    computation: (tabs, previous) =>
      tabs.find((tab) => tab.id === previous?.value?.id) ?? tabs[0],
  });

  public itemEnabled = computed(
    () => this.activeTab()?.canModify ?? (() => false),
  );

  public selectedItem = computed(() =>
    ownedEquipmentItem(this.selectedEquipmentItemId()),
  );

  public selectedItemDisplay = computed(() => {
    const item = this.selectedItem();
    return item ? equipmentItemPreviewDisplay(item) : undefined;
  });

  // Only equipped gear is locked mid-fight.
  public modifiable = computed(
    () => this.selectedSource() === 'armory' || canModifyEquipment(),
  );

  // Union of every unlocked tab, so switching tabs never drops the selected item out of the armory list.
  public armoryFilter = (entry: EquipmentArmoryEntry) =>
    this.tabs().some((tab) => tab.canModify(entry.item));

  public slotCountFor(item: EquipmentItem): number {
    return equipmentItemSlotCount(item);
  }

  public selectTab(id: string): void {
    this.activeTab.set(this.tabs().find((tab) => tab.id === id));
  }
}
