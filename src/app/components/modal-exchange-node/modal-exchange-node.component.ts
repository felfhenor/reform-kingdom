import { formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  LOCALE_ID,
  viewChild,
} from '@angular/core';
import { DetailCollectibleEffectsComponent } from '@components/detail-collectible-effects/detail-collectible-effects.component';
import { RowCostSlotsComponent } from '@components/row-cost-slots/row-cost-slots.component';
import { RowNpcPortraitComponent } from '@components/row-npc-portrait/row-npc-portrait.component';
import { SlotArmoryItemComponent } from '@components/slot-armory-item/slot-armory-item.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { SlotRequirementComponent } from '@components/slot-requirement/slot-requirement.component';
import { TooltipItemPreviewComponent } from '@components/tooltip-item-preview/tooltip-item-preview.component';
import {
  FFAtlasImageComponent,
  FFBlankSlateComponent,
  FFButtonComponent,
  FFFocusRowDirective,
  FFIconComponent,
  FFModalComponent,
  TippyDirective,
} from '@felfhenor/ui';
import { getEntry } from '@helpers/content';
import {
  activeExchangeNode,
  exchangeNodeCloseIfGone,
} from '@helpers/engine/ui';
import {
  exchangeHasOnlyEquippedInputs,
  exchangeInputHints,
  exchangeNodeActionLabel,
  exchangeNodeEmptyText,
  exchangePerformEquipment,
  exchangePerformItem,
  exchangePerformOutput,
  exchangeRows,
} from '@helpers/exchange/exchange.ui';
import { getMaterialQuantity } from '@helpers/index';
import { isPartyAtNode } from '@helpers/world';
import { worldNodeExchange } from '@helpers/world-node/world-nodes';
import type { ExchangeItemRow, ExchangeRow, ItemContent } from '@interfaces';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { TPipe } from '@pipes/t.pipe';
import { AnimationService } from '@services/animation.service';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';

@Component({
  selector: 'app-modal-exchange-node',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    RowNpcPortraitComponent,
    ContentNamePipe,
    FFFocusRowDirective,
    FFButtonComponent,
    FFAtlasImageComponent,
    FFBlankSlateComponent,
    DetailCollectibleEffectsComponent,
    FFModalComponent,
    RowCostSlotsComponent,
    SlotArmoryItemComponent,
    SlotRarityOutlineComponent,
    TippyDirective,
    TooltipItemPreviewComponent,
    FFIconComponent,
    SlotRequirementComponent,
    SweetAlert2Module,
  ],
  templateUrl: './modal-exchange-node.component.html',
})
export class ModalExchangeNodeComponent {
  private locale = inject(LOCALE_ID);
  private anim = inject(AnimationService);

  private gemsSwal = viewChild<SwalComponent>('gemsSwal');

  public entry = activeExchangeNode;

  public actionLabel = computed(() => {
    const node = this.node();
    return node ? exchangeNodeActionLabel(node) : '';
  });

  public emptyText = computed(() => {
    const node = this.node();
    return node ? exchangeNodeEmptyText(node) : '';
  });

  public node = computed(() => {
    const entry = activeExchangeNode();
    return entry ? worldNodeExchange(entry) : undefined;
  });

  public isAtNode = computed(() => {
    const entry = activeExchangeNode();
    return !!entry && isPartyAtNode(entry.nodeName);
  });

  public rows = computed<ExchangeRow[]>(() => {
    const node = this.node();
    return node ? exchangeRows(node) : [];
  });

  public inputHints = computed(() => {
    const node = this.node();
    return node ? exchangeInputHints(node) : [];
  });

  public showUnequipHint = computed(() => {
    const node = this.node();
    return !!node && exchangeHasOnlyEquippedInputs(node);
  });

  public rowTrack(row: ExchangeRow): string {
    return row.kind === 'Equipment'
      ? `${row.exchangeIndex}:${row.item.id}`
      : `${row.exchangeIndex}`;
  }

  public itemInput(row: ExchangeItemRow) {
    return {
      item: getEntry<ItemContent>(row.exchange.input.itemId)!,
      required: row.exchange.input.required,
    };
  }

  public itemOutput(row: ExchangeItemRow) {
    return {
      item: getEntry<ItemContent>(row.exchange.output.itemId)!,
      quantity: row.exchange.output.quantity,
    };
  }

  public inputRequirement(row: ExchangeItemRow): string {
    const ownedTotal = getMaterialQuantity(row.exchange.input.itemId);

    const owned = formatNumber(ownedTotal, this.locale);
    const quantity = formatNumber(row.exchange.input.required, this.locale);
    return `${row.inputName} (${owned}/${quantity})`;
  }

  public async perform(row: ExchangeRow, rowEl: HTMLElement): Promise<void> {
    const entry = activeExchangeNode();
    if (!entry || !this.isAtNode() || !row.canAfford) return;

    if (row.kind === 'Equipment' && row.losesGems) {
      const result = await this.gemsSwal()?.fire();
      if (!result?.isConfirmed) return;
    }

    const burst = this.captureBurst(row, rowEl);
    void this.performRow(entry.nodeName, row).then((ok) => {
      if (!ok) return;
      // A merchant leaves after its trade, so its modal closes under the burst.
      burst?.(!this.node());
      exchangeNodeCloseIfGone(entry);
    });
  }

  private captureBurst(
    row: ExchangeRow,
    rowEl: HTMLElement,
  ): ((dialogClosing: boolean) => void) | undefined {
    const slot = rowEl.querySelector<HTMLElement>('.exchange-output');
    const rarity =
      row.kind === 'Equipment' || row.kind === 'Item'
        ? row.outputContent.rarity
        : row.display.rarity;
    return slot ? this.anim.captureRewardBurst(slot, rarity) : undefined;
  }

  private performRow(nodeName: string, row: ExchangeRow): Promise<boolean> {
    if (row.kind === 'Equipment') {
      return exchangePerformEquipment(nodeName, row.exchangeIndex, row.item.id);
    }
    if (row.kind === 'Item') {
      return exchangePerformItem(nodeName, row.exchangeIndex);
    }
    return exchangePerformOutput(nodeName, row.exchangeIndex);
  }
}
