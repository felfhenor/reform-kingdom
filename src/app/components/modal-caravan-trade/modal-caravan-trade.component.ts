import { formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  LOCALE_ID,
  viewChild,
} from '@angular/core';
import { ModalTradeQuantityComponent } from '@components/modal-trade-quantity/modal-trade-quantity.component';
import { RowNpcPortraitComponent } from '@components/row-npc-portrait/row-npc-portrait.component';
import { SlotCaravanTokenTradeComponent } from '@components/slot-caravan-token-trade/slot-caravan-token-trade.component';
import { SlotCaravanTradeComponent } from '@components/slot-caravan-trade/slot-caravan-trade.component';
import { SlotCommissionComponent } from '@components/slot-commission/slot-commission.component';
import { FFBlankSlateComponent, FFModalComponent } from '@felfhenor/ui';
import {
  caravanState,
  caravanTicksUntilReset,
  caravanTimerLabel,
  caravanTimerUrgency,
} from '@helpers/caravan/caravan';
import {
  caravanExecuteTokenTrade,
  caravanExecuteTrade,
} from '@helpers/caravan/caravan-trade.ui';
import {
  caravanTokenTradeDisplay,
  caravanTradeDisplay,
} from '@helpers/caravan/caravan-trade-display.ui';
import {
  caravanIsTradeSoldOut,
  caravanTradeMaxQuantity,
  caravanTradeOwnedQuantity,
  caravanTradePrice,
  caravanTradeRemaining,
  caravanTradeUnlockOwned,
} from '@helpers/caravan/caravan-trade-quantity';
import {
  caravanTokenTradesForRun,
  caravanTradesForRun,
} from '@helpers/chaos/chaos-rows';
import { commissionFulfill } from '@helpers/commission/commission-fulfill';
import { commissionRowViewModel } from '@helpers/commission/commission-fulfill.ui';
import { commissionReroll } from '@helpers/commission/commission-reroll.ui';
import { getEntry } from '@helpers/content/content';
import { notifySuccess } from '@helpers/engine/notify';
import { playSFX } from '@helpers/engine/sfx';
import { activeCaravanNode } from '@helpers/engine/ui';
import { t } from '@helpers/i18n/i18n';
import { worldNodeCaravan } from '@helpers/world-node/world-nodes';
import type {
  CaravanTokenTradeRow,
  CaravanTraderContent,
  CaravanTradeRow,
  ResolvedDrop,
} from '@interfaces';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-modal-caravan-trade',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    RowNpcPortraitComponent,
    ContentNamePipe,
    FFBlankSlateComponent,
    SlotCaravanTradeComponent,
    SlotCaravanTokenTradeComponent,
    SlotCommissionComponent,
    FFModalComponent,
    ModalTradeQuantityComponent,
  ],
  templateUrl: './modal-caravan-trade.component.html',
})
export class ModalCaravanTradeComponent {
  private locale = inject(LOCALE_ID);

  private quantityPrompt = viewChild(ModalTradeQuantityComponent);

  public entry = computed(() => activeCaravanNode());

  public caravan = computed(() => {
    const entry = this.entry();
    return entry ? worldNodeCaravan(entry) : undefined;
  });

  private nodeState = computed(() => {
    const caravan = this.caravan();
    return caravan ? caravanState(caravan.id) : undefined;
  });

  public trader = computed(() => {
    const traderId = this.nodeState()?.traderId;
    return traderId ? getEntry<CaravanTraderContent>(traderId) : undefined;
  });

  public tokenTrades = computed<CaravanTokenTradeRow[]>(() => {
    const trader = this.trader();
    if (!trader) return [];

    return caravanTokenTradesForRun(trader.tokenTrades)
      .map((trade, index) => ({ index, trade }))
      .filter(({ trade }) => !caravanTradeUnlockOwned(trade));
  });

  public commission = computed(() => {
    const entry = this.entry();
    return entry ? commissionRowViewModel(entry) : undefined;
  });

  public trades = computed<CaravanTradeRow[]>(() => {
    const caravan = this.caravan();
    const trader = this.trader();
    const state = this.nodeState();
    if (!caravan || !trader || !state) return [];

    const traderTrades = caravanTradesForRun(trader.trades);
    return state.activeTradeIndices
      .map((index) =>
        traderTrades[index] ? { index, trade: traderTrades[index] } : undefined,
      )
      .filter(
        (
          entry,
        ): entry is { index: number; trade: (typeof trader.trades)[number] } =>
          !!entry,
      )
      .map(({ index, trade }) => ({
        index,
        trade,
        equipmentItem: state.rolledEquipment?.[index],
        price: caravanTradePrice(caravan, trade),
        remaining: caravanTradeRemaining(trade, state.tradeCounts, index),
        soldOut: caravanIsTradeSoldOut(trade, state.tradeCounts, index),
        maxQuantity: caravanTradeMaxQuantity(
          caravan,
          trade,
          state.tradeCounts,
          index,
        ),
        ownedQuantity: caravanTradeOwnedQuantity(trade),
      }));
  });

  private ticksUntilReset = computed(() => {
    const caravan = this.caravan();
    return caravan ? caravanTicksUntilReset(caravan, this.nodeState()) : 0;
  });

  public timerLabel = computed(() => {
    const caravan = this.caravan();
    return caravan ? caravanTimerLabel(caravan, this.nodeState()) : undefined;
  });

  public timerUrgency = computed(() =>
    caravanTimerUrgency(this.ticksUntilReset()),
  );

  public fulfillCommission(): Promise<ResolvedDrop[] | undefined> {
    const row = this.commission();
    return row ? commissionFulfill(row.caravanId) : Promise.resolve(undefined);
  }

  public rerollCommission(): Promise<boolean> {
    const row = this.commission();
    return row ? commissionReroll(row.caravanId) : Promise.resolve(false);
  }

  public async requestTrade(
    row: CaravanTradeRow,
    skipConfirm = false,
  ): Promise<void> {
    if (row.soldOut) return;

    const verb = row.trade.type === 'sell' ? 'Buy' : 'Sell';
    const name =
      caravanTradeDisplay(row.trade, row.equipmentItem)?.name ?? 'this';
    const quantity =
      (await this.quantityPrompt()?.ask(
        {
          verb,
          name,
          price: row.price,
          tokenPrice: row.trade.tokenCost,
          maxQuantity: row.maxQuantity,
          allowMax: true,
        },
        skipConfirm,
      )) ?? 0;
    if (quantity > 0) await this.commitTrade(row, quantity);
  }

  private async commitTrade(
    row: CaravanTradeRow,
    quantity: number,
  ): Promise<void> {
    const entry = this.entry();
    if (!entry) return;

    // A bulk equipment buy only gets the previewed roll for the first unit
    // (the rest are freshly rolled) - use the plain content name so the
    // toast doesn't imply every unit shares that one roll's affixes.
    const previewedItem = quantity === 1 ? row.equipmentItem : undefined;
    const name = caravanTradeDisplay(row.trade, previewedItem)?.name ?? 'item';
    if (!(await caravanExecuteTrade(entry, row.index, quantity))) return;
    playSFX('item-get-minor', 0);

    const bought = row.trade.type === 'sell';
    const params = { name, quantity: formatNumber(quantity, this.locale) };
    if (quantity > 1) {
      notifySuccess(
        bought
          ? t('modalCaravanTrade.youBoughtQuantity', params)
          : t('modalCaravanTrade.youSoldQuantity', params),
      );
      return;
    }
    notifySuccess(
      bought
        ? t('modalCaravanTrade.youBought2', params)
        : t('modalCaravanTrade.youSold', params),
    );
  }

  public async buyTokenTrade(row: CaravanTokenTradeRow): Promise<void> {
    const entry = this.entry();
    if (!entry) return;

    const name = caravanTokenTradeDisplay(row.trade)?.name ?? 'item';
    if (!(await caravanExecuteTokenTrade(entry, row.index))) return;
    playSFX('item-get-minor', 0);

    notifySuccess(t('modalCaravanTrade.youBought', { name }));
  }
}
