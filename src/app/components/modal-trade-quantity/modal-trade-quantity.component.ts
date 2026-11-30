import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import { formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  LOCALE_ID,
  viewChild,
} from '@angular/core';
import { caravanTradeQuantityFromInput } from '@helpers/caravan/caravan-trade-quantity.ui';
import type { TradeQuantityPrompt } from '@interfaces';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';

@Component({
  selector: 'app-modal-trade-quantity',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, SweetAlert2Module],
  templateUrl: './modal-trade-quantity.component.html',
})
export class ModalTradeQuantityComponent {
  private locale = inject(LOCALE_ID);
  private confirmSwal = viewChild<SwalComponent>('confirmSwal');
  private quantitySwal = viewChild<SwalComponent>('quantitySwal');

  // Resolves to the chosen quantity, 0 if cancelled. A single available unit skips straight to a yes/no.
  public async ask(
    prompt: TradeQuantityPrompt,
    skipConfirm = false,
  ): Promise<number> {
    if (prompt.maxQuantity <= 0) return 0;
    if (skipConfirm) return 1;

    const gold = t('modalTradeQuantity.gold', {
      gold: formatNumber(prompt.price, this.locale),
    });
    const price = prompt.tokenPrice
      ? t('modalTradeQuantity.andTraderScrip', {
          gold,
          scrip: formatNumber(prompt.tokenPrice, this.locale),
        })
      : gold;
    return prompt.maxQuantity === 1
      ? this.askSingle(prompt, price)
      : this.askQuantity(prompt, price);
  }

  private async askSingle(
    prompt: TradeQuantityPrompt,
    price: string,
  ): Promise<number> {
    const swal = this.confirmSwal();
    if (!swal) return 0;

    const isBuy = prompt.verb === 'Buy';
    swal.swalOptions = {
      text: t(
        isBuy
          ? 'modalTradeQuantity.buyOneFor'
          : 'modalTradeQuantity.sellOneFor',
        { name: prompt.name, price },
      ),
      confirmButtonText: t(
        isBuy ? 'modalTradeQuantity.yesBuyIt' : 'modalTradeQuantity.yesSellIt',
      ),
    };
    const result = await swal.fire();
    return result.isConfirmed ? 1 : 0;
  }

  private async askQuantity(
    prompt: TradeQuantityPrompt,
    price: string,
  ): Promise<number> {
    const swal = this.quantitySwal();
    if (!swal) return 0;

    const isBuy = prompt.verb === 'Buy';
    swal.swalOptions = {
      text: t(
        isBuy
          ? 'modalTradeQuantity.howManyBuy'
          : 'modalTradeQuantity.howManySell',
        { name: prompt.name, price },
      ),
      inputValue: 1,
      inputAttributes: { min: '0', max: `${prompt.maxQuantity}` },
      showDenyButton: !!prompt.allowMax,
      denyButtonText: t(
        isBuy ? 'modalTradeQuantity.buyMax' : 'modalTradeQuantity.sellMax',
        { count: formatNumber(prompt.maxQuantity, this.locale) },
      ),
    };
    const result = await swal.fire();
    if (result.isDenied) return prompt.maxQuantity;
    return result.isConfirmed
      ? caravanTradeQuantityFromInput(result.value, prompt.maxQuantity)
      : 0;
  }
}
