import { formatNumber, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  LOCALE_ID,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CurrencyCostComponent } from '@components/currency-cost/currency-cost';
import { caravanTradeQuantityFromInput } from '@helpers/caravan/caravan-trade-quantity.ui';
import { t } from '@helpers/i18n/i18n';
import { goldCoinId, traderTokenId } from '@helpers/item/materials';
import type { I18nKey, TradeQuantityPrompt } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import {
  SwalPortalTargets,
  SweetAlert2Module,
} from '@sweetalert2/ngx-sweetalert2';
import { fromEvent } from 'rxjs';

// Placeholder split out of the translated sentence so the price renders as currency icons.
const PRICE_SLOT = '\u0000';

@Component({
  selector: 'app-modal-trade-quantity',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, SweetAlert2Module, NgTemplateOutlet, CurrencyCostComponent],
  templateUrl: './modal-trade-quantity.component.html',
})
export class ModalTradeQuantityComponent {
  private locale = inject(LOCALE_ID);
  private destroyRef = inject(DestroyRef);
  public swalTargets = inject(SwalPortalTargets);
  private confirmSwal = viewChild<SwalComponent>('confirmSwal');
  private quantitySwal = viewChild<SwalComponent>('quantitySwal');

  public goldItemId = goldCoinId();
  public traderTokenItemId = traderTokenId();
  public textBefore = signal('');
  public textAfter = signal('');
  public price = signal(0);
  public tokenPrice = signal(0);
  public quantity = signal(1);
  private maxQuantity = signal(1);

  public totalPrice = computed(() => this.price() * this.quantity());
  public totalTokenPrice = computed(() => this.tokenPrice() * this.quantity());

  // Resolves to the chosen quantity, 0 if cancelled. A single available unit skips straight to a yes/no.
  public async ask(
    prompt: TradeQuantityPrompt,
    skipConfirm = false,
  ): Promise<number> {
    if (prompt.maxQuantity <= 0) return 0;
    if (skipConfirm) return 1;

    this.price.set(prompt.price);
    this.tokenPrice.set(prompt.tokenPrice ?? 0);
    this.quantity.set(1);
    this.maxQuantity.set(prompt.maxQuantity);
    return prompt.maxQuantity === 1
      ? this.askSingle(prompt)
      : this.askQuantity(prompt);
  }

  public watchQuantity(modal: HTMLElement): void {
    const input = modal.querySelector<HTMLInputElement>('input.swal2-input');
    if (!input) return;

    fromEvent(input, 'input')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() =>
        this.quantity.set(
          caravanTradeQuantityFromInput(input.value, this.maxQuantity()),
        ),
      );
  }

  private setText(key: I18nKey, name: string): void {
    const [before, after = ''] = t(key, { name, price: PRICE_SLOT }).split(
      PRICE_SLOT,
    );
    this.textBefore.set(before);
    this.textAfter.set(after);
  }

  private async askSingle(prompt: TradeQuantityPrompt): Promise<number> {
    const swal = this.confirmSwal();
    if (!swal) return 0;

    const isBuy = prompt.verb === 'Buy';
    this.setText(
      isBuy ? 'modalTradeQuantity.buyOneFor' : 'modalTradeQuantity.sellOneFor',
      prompt.name,
    );
    swal.swalOptions = {
      confirmButtonText: t(
        isBuy ? 'modalTradeQuantity.yesBuyIt' : 'modalTradeQuantity.yesSellIt',
      ),
    };
    const result = await swal.fire();
    return result.isConfirmed ? 1 : 0;
  }

  private async askQuantity(prompt: TradeQuantityPrompt): Promise<number> {
    const swal = this.quantitySwal();
    if (!swal) return 0;

    const isBuy = prompt.verb === 'Buy';
    this.setText(
      isBuy
        ? 'modalTradeQuantity.howManyBuy'
        : 'modalTradeQuantity.howManySell',
      prompt.name,
    );
    swal.swalOptions = {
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
