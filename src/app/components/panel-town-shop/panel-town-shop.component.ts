import { FFButtonComponent } from '@ff/components/button/button.component';
import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  viewChild,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { CurrencyCostComponent } from '@components/currency-cost/currency-cost';
import { ModalTradeQuantityComponent } from '@components/modal-trade-quantity/modal-trade-quantity.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { TooltipItemPreviewComponent } from '@components/tooltip-item-preview/tooltip-item-preview.component';
import { FFListRowDirective } from '@ff/controls/ff-list-row.directive';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { ffModalOpen } from '@ff/modal/ff-modal-stack';
import { notifyError, notifySuccess } from '@helpers/engine/notify';
import { getGoldQuantity, goldCoinId } from '@helpers/item/materials';
import { globalEffectSumsState } from '@helpers/state-game';
import { townStockPrice } from '@helpers/town/shop/town-price';
import { townShopItemCap } from '@helpers/town/shop/town-shop-access';
import { townStock, townStockDisplay } from '@helpers/town/shop/town-stock';
import {
  townStockBonusCombatStats,
  townStockBonusResistances,
  townStockBonusStats,
  townStockExpiresIn,
} from '@helpers/town/shop/town-stock.ui';
import { townStockAffordable } from '@helpers/town/shop/town-trade';
import { townExecuteTrade } from '@helpers/town/shop/town-trade.ui';
import type { TownContent, TownStockEntry, TownStockRow } from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { FFBadgeCountComponent } from '@ff/components/badge-count/badge-count.component';

@Component({
  selector: 'app-panel-town-shop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    FFBadgeCountComponent,
    TPipe,
    FFBlankSlateComponent,
    CurrencyCostComponent,
    ModalTradeQuantityComponent,
    TippyDirective,
    TooltipItemPreviewComponent,
    SlotRarityOutlineComponent,
    FFListRowDirective,
    FFSfxDirective,
  ],
  host: { class: 'card shadow-sm flex flex-col min-h-0' },
  templateUrl: './panel-town-shop.component.html',
})
export class PanelTownShopComponent {
  public town = input.required<TownContent>();

  private quantityPrompt = viewChild(ModalTradeQuantityComponent);

  public goldCoinItemId = goldCoinId();

  public stockCap = computed(() => townShopItemCap(this.town().id));
  public sellsNoEquipment = computed(
    () => globalEffectSumsState().townShopNoEquipment,
  );

  public stockRows = computed<TownStockRow[]>(() => {
    const town = this.town();
    const goldQuantity = getGoldQuantity();

    return townStock(town.id).map((entry, index) => {
      const price = townStockPrice(town, entry);
      return {
        index,
        entry,
        price,
        affordable:
          price !== undefined && townStockAffordable(price, goldQuantity),
        expiresIn: townStockExpiresIn(entry, town),
      };
    });
  });

  public openMaterialsModal(): void {
    ffModalOpen('town-materials');
  }

  public stockEntryName(entry: TownStockEntry): string {
    return townStockDisplay(entry)?.name ?? t('panelTownShop.unknownItem');
  }

  public stockRowDisplay(entry: TownStockEntry) {
    return townStockDisplay(entry);
  }

  public stockRowBonusStats(entry: TownStockEntry) {
    return townStockBonusStats(entry);
  }

  public stockRowBonusResistances(entry: TownStockEntry) {
    return townStockBonusResistances(entry);
  }

  public stockRowBonusCombatStats(entry: TownStockEntry) {
    return townStockBonusCombatStats(entry);
  }

  public async requestTrade(
    row: TownStockRow,
    skipConfirm = false,
  ): Promise<void> {
    if (row.price === undefined || !row.affordable) return;

    const name = this.stockEntryName(row.entry);
    const quantity =
      (await this.quantityPrompt()?.ask(
        { verb: 'Buy', name, price: row.price, maxQuantity: 1 },
        skipConfirm,
      )) ?? 0;
    if (quantity > 0) await this.buy(row, name);
  }

  private async buy(row: TownStockRow, name: string): Promise<void> {
    const town = this.town();

    try {
      if (!(await townExecuteTrade(town.id, row.entry.equipmentItem.id)))
        return;
    } catch (err) {
      notifyError(err instanceof Error ? err.message : String(err));
      return;
    }

    notifySuccess(t('panelTownShop.youBought', { name }));
  }
}
