import { DecimalPipe, formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
  output,
  viewChildren,
} from '@angular/core';
import { ButtonTravelHereComponent } from '@components/button-travel-here/button-travel-here.component';
import { CurrencyCostComponent } from '@components/currency-cost/currency-cost';
import { SlotCompletionRewardComponent } from '@components/slot-completion-reward/slot-completion-reward.component';
import { SlotRequirementComponent } from '@components/slot-requirement/slot-requirement.component';
import { FFButtonComponent, FFFocusRowDirective } from '@felfhenor/ui';
import { commissionRarity } from '@helpers/commission/commission-requirement.ui';
import { commissionDisplayName } from '@helpers/commission/commission-turn-in';
import { getEntry } from '@helpers/content';
import { recipesProducing } from '@helpers/crafting/recipes';
import { kingdomSubviewShow } from '@helpers/engine';
import { playSFX } from '@helpers/engine/sfx';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { goldCoinId } from '@helpers/item/materials';
import { bestiaryDropQuantityLabel } from '@helpers/kingdom/bestiary.ui';
import { rewardKey } from '@helpers/world-node/world-node-rewards';
import type {
  CommissionRequirementEntry,
  CommissionSlotDisplay,
  DroppedReward,
  EquipmentId,
  ItemId,
  KingdomSubview,
  ResolvedDrop,
  TradeskillContent,
  TradeskillId,
} from '@interfaces';
import { ContentDescriptionPipe } from '@pipes/content-description.pipe';
import { TPipe } from '@pipes/t.pipe';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';

@Component({
  selector: 'app-slot-commission',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    ContentDescriptionPipe,
    ButtonTravelHereComponent,
    SlotRequirementComponent,
    DecimalPipe,
    SlotCompletionRewardComponent,
    FFButtonComponent,
    FFFocusRowDirective,
    CurrencyCostComponent,
    SweetAlert2Module,
  ],
  templateUrl: './slot-commission.component.html',
})
export class SlotCommissionComponent {
  private locale = inject(LOCALE_ID);

  public row = input.required<CommissionSlotDisplay>();

  // True when already rendered inside the row's own location modal (a caravan's trade popup, a town's Quests tab) - hides the redundant travel button.
  public isInLocationModal = input(false);

  // Which system to call (caravan vs. town) - supplied by the caller so this component stays generic.
  public fulfill = input.required<() => Promise<ResolvedDrop[] | undefined>>();

  // Caravan rows only - omitted where a commission can't be rerolled (towns).
  public reroll = input<() => Promise<boolean>>();

  public turnIn = output<void>();

  private rewardSlots = viewChildren(SlotCompletionRewardComponent);

  public goldCoinItemId = goldCoinId();

  public commissionName = computed(() =>
    commissionDisplayName(this.row().commission?.name ?? 'Commission'),
  );

  public rarityLabel = computed(() =>
    commissionRarity(this.row().requirementEntries),
  );

  public turnInBlocked = computed(() => {
    const { isPartyHere, canFulfill } = this.row();
    if (!isPartyHere) return t('travel.notHere');
    return canFulfill ? undefined : t('slotCommission.requirementsNotMet');
  });

  public requirementTooltip(entry: CommissionRequirementEntry): string {
    const name = entry.content ? contentName(entry.content) : '???';
    const owned = formatNumber(entry.owned, this.locale);
    const quantity = formatNumber(entry.quantity, this.locale);
    return `${name} (${owned}/${quantity})`;
  }

  // Commission rewards aren't level-scaled, so the level passed here is inert.
  public rewardQuantityLabel(reward: DroppedReward): string {
    return bestiaryDropQuantityLabel(reward, 1);
  }

  // Snapshotted first, since a fulfilled row hides its rewards.
  public async doTurnIn(): Promise<void> {
    const bursts = this.rewardSlots().map((slot) => ({
      key: rewardKey(slot.reward()),
      play: slot.captureBurst(),
    }));
    const granted = await this.fulfill()();
    if (!granted) return;
    playSFX('item-get-minor', 0);
    const grantedKeys = new Set(granted.map(rewardKey));
    bursts.forEach(({ key, play }) => {
      if (grantedKeys.has(key)) play(false);
    });
    this.turnIn.emit();
  }

  public async doReroll(): Promise<void> {
    await this.reroll()?.();
  }

  public tradeskillForRequirement(
    requirement: CommissionRequirementEntry,
  ): TradeskillId | undefined {
    const isCraftable =
      requirement.kind === 'item' || requirement.kind === 'equipment';
    if (!isCraftable || !requirement.content) return undefined;

    const resultId = requirement.content.id as ItemId | EquipmentId;
    return recipesProducing(resultId)[0]?.tradeskillId;
  }

  public navigateToTradeskill(requirement: CommissionRequirementEntry): void {
    const tradeskillForRequirement = this.tradeskillForRequirement(requirement);
    if (!tradeskillForRequirement) return;

    const tradeskillRef = getEntry<TradeskillContent>(tradeskillForRequirement);
    if (!tradeskillRef) return;

    kingdomSubviewShow(
      `tradeskill-${tradeskillRef.name.toLowerCase()}` as KingdomSubview,
    );
  }
}
