import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { DetailItemPreviewComponent } from '@components/detail-item-preview/detail-item-preview.component';
import { RowAffixEffectsComponent } from '@components/row-affix-effects/row-affix-effects.component';
import { RowCurrencyCostComponent } from '@components/row-currency-cost/row-currency-cost.component';
import { RowInfusedMaterialsComponent } from '@components/row-infused-materials/row-infused-materials.component';
import { FFSlotButtonContainerComponent } from '@ff/components/slot-button-container/slot-button-container.component';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { FFTeleportToDirective } from '@ff/portal/ff-teleport-to.directive';
import { equipmentItemAffixDisplays } from '@helpers/item/affix-display.ui';
import { equipmentItemSlotCount } from '@helpers/item/infusion';
import { equipmentItemReforgeCost } from '@helpers/item/reforge';
import {
  equipmentReforge,
  isEquipmentItemReforgeable,
  reforgeMayDestroyGems,
} from '@helpers/item/reforge.ui';
import { worldNodeCanAffordCost } from '@helpers/world-node/world-node-cost';
import type { EquipmentItem, ItemPreviewDisplay } from '@interfaces';
import { AnimationService } from '@services/animation.service';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';

@Component({
  selector: 'app-panel-kingdom-workshop-reforge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    FFBlankSlateComponent,
    DetailItemPreviewComponent,
    RowAffixEffectsComponent,
    RowCurrencyCostComponent,
    RowInfusedMaterialsComponent,
    FFButtonComponent,
    FFSlotButtonContainerComponent,
    SweetAlert2Module,
    FFTeleportToDirective,
  ],
  host: { class: 'contents' },
  templateUrl: './panel-kingdom-workshop-reforge.component.html',
})
export class PanelKingdomWorkshopReforgeComponent {
  private anim = inject(AnimationService);

  public item = input.required<EquipmentItem>();
  public display = input.required<ItemPreviewDisplay>();
  public modifiable = input.required<boolean>();
  public actionOutlet = input.required<string>();

  private reforgeSwal = viewChild<SwalComponent>('reforgeSwal');

  public reforging = signal(false);

  public slotCount = computed(() => equipmentItemSlotCount(this.item()));

  // The affix rows below already show these.
  public previewDisplay = computed(() => ({
    ...this.display(),
    miscAffixDescriptions: undefined,
  }));

  public affixDisplays = computed(() =>
    equipmentItemAffixDisplays(this.item()),
  );

  public cost = computed(() => equipmentItemReforgeCost(this.item()));

  public reforgeable = computed(() => isEquipmentItemReforgeable(this.item()));

  public canAfford = computed(() => worldNodeCanAffordCost(this.cost()));

  public mayDestroyGems = computed(() => reforgeMayDestroyGems(this.item()));

  public canReforge = computed(
    () =>
      this.reforgeable() &&
      this.canAfford() &&
      this.modifiable() &&
      !this.reforging(),
  );

  public onAffixEnter(event: AnimationCallbackEvent, index: number): void {
    this.anim.staggerIn(event.target, index);
  }

  public requestReforge(skipConfirm = false): void {
    if (skipConfirm) {
      void this.confirmReforge();
      return;
    }

    const swal = this.reforgeSwal();
    if (!swal) return;

    // A plain setter, so it applies before the synchronous fire() below.
    swal.swalOptions = {
      text: this.mayDestroyGems()
        ? t('panelKingdomWorkshopReforge.rerollDestroysGems')
        : t('panelKingdomWorkshopReforge.rerollKeepsInfusions'),
    };
    swal.fire();
  }

  public async confirmReforge(): Promise<void> {
    if (!this.canReforge()) return;

    this.reforging.set(true);
    try {
      await equipmentReforge(this.item().id);
    } finally {
      this.reforging.set(false);
    }
  }
}
