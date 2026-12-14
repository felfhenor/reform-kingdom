import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { DetailItemPreviewComponent } from '@components/detail-item-preview/detail-item-preview.component';
import { RowAffixEffectsComponent } from '@components/row-affix-effects/row-affix-effects.component';
import { RowCurrencyCostComponent } from '@components/row-currency-cost/row-currency-cost.component';
import { RowInfusedMaterialsComponent } from '@components/row-infused-materials/row-infused-materials.component';
import {
  FFBlankSlateComponent,
  FFButtonComponent,
  FFTeleportToDirective,
} from '@felfhenor/ui';
import { t } from '@helpers/i18n/i18n';
import { equipmentItemAffixDisplays } from '@helpers/item/affix-display.ui';
import { equipmentItemSlotCount } from '@helpers/item/infusion';
import { equipmentItemReforgeCost } from '@helpers/item/reforge';
import {
  equipmentReforge,
  isEquipmentItemReforgeable,
  reforgedBestAffixRarity,
  reforgeMayDestroyGems,
} from '@helpers/item/reforge.ui';
import { worldNodeCanAffordCost } from '@helpers/world-node/world-node-cost';
import type { EquipmentItem, ItemPreviewDisplay } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';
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
  private preview = viewChild.required<
    DetailItemPreviewComponent,
    ElementRef<HTMLElement>
  >('preview', { read: ElementRef });

  public reforging = signal(false);

  public slotCount = computed(() => equipmentItemSlotCount(this.item()));

  // The affix rows below already show these.
  public previewDisplay = computed(() => ({
    ...this.display(),
    miscAffixDescriptions: undefined,
    curseDescriptions: undefined,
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
    void swal.fire();
  }

  public async confirmReforge(): Promise<void> {
    if (!this.canReforge()) return;

    const itemId = this.item().id;
    this.reforging.set(true);
    try {
      if (await equipmentReforge(itemId)) this.burstFromIcon(itemId);
    } finally {
      this.reforging.set(false);
    }
  }

  private burstFromIcon(itemId: EquipmentItem['id']): void {
    const icon = this.preview().nativeElement.querySelector<HTMLElement>(
      'app-slot-rarity-outline',
    );
    if (!icon) return;
    this.anim.captureRewardBurst(icon, reforgedBestAffixRarity(itemId))(false);
  }
}
