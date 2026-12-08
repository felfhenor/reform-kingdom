import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  linkedSignal,
  signal,
} from '@angular/core';
import { OptionRewardComponent } from '@components/option-reward/option-reward.component';
import { RowCostSlotsComponent } from '@components/row-cost-slots/row-cost-slots.component';
import {
  FFButtonComponent,
  FFFocusRowDirective,
  ffModalClose,
  FFModalComponent,
  ffModalIsOpen,
} from '@felfhenor/ui';
import { activeHappeningChoice } from '@helpers/engine/ui';
import {
  happeningChoiceDropRows,
  happeningChoiceResultText,
  happeningChoiceRows,
  happeningChoose,
  happeningEngageForced,
} from '@helpers/happening/happening-choice.ui';
import { happeningForcedAtSlot } from '@helpers/happening/happening-slot';
import { contentText } from '@helpers/i18n/i18n-content';
import { isPartyAtNode } from '@helpers/world';
import type { HappeningChoiceApplied, HappeningChoiceRow } from '@interfaces';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-modal-happening-choice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    ContentNamePipe,
    DecimalPipe,
    FFButtonComponent,
    FFFocusRowDirective,
    FFModalComponent,
    OptionRewardComponent,
    RowCostSlotsComponent,
  ],
  templateUrl: './modal-happening-choice.component.html',
})
export class ModalHappeningChoiceComponent {
  public active = activeHappeningChoice;

  // A second click before the first write lands would report a false error.
  private busy = signal(false);

  // The dialog stays mounted when closed, so this stops the reward sparkle.
  public isOpen = computed(() => ffModalIsOpen('happening-choice'));

  // Reset by each open, which sets a new active choice.
  public chosen = linkedSignal<
    unknown,
    { optionIndex: number; applied: HappeningChoiceApplied } | undefined
  >({
    source: () => this.active(),
    computation: () => undefined,
  });

  public prompt = computed(() => {
    const active = this.active();
    return active ? contentText(active.happening, 'prompt') : '';
  });

  public rows = computed(() => {
    const active = this.active();
    return active ? happeningChoiceRows(active.happening) : [];
  });

  public isAtNode = computed(() => {
    const active = this.active();
    return !!active && isPartyAtNode(active.entry.nodeName);
  });

  // Holds the choice, or the follow-up a result left, until it's faced.
  public followUp = computed(() => {
    const active = this.active();
    return active && this.isAtNode()
      ? happeningForcedAtSlot(active.entry.nodeName)
      : undefined;
  });

  // A rolled result can always be dismissed; a follow-up it left reopens right after.
  public canClose = computed(() => !this.followUp() || !!this.chosen());

  public resultText = computed(() => {
    const active = this.active();
    const chosen = this.chosen();
    return active && chosen
      ? happeningChoiceResultText(
          active.happening,
          chosen.optionIndex,
          chosen.applied,
        )
      : '';
  });

  public drops = computed(() =>
    happeningChoiceDropRows(this.chosen()?.applied.drops ?? []),
  );

  public async choose(row: HappeningChoiceRow): Promise<void> {
    const active = this.active();
    if (!active || this.busy()) return;

    this.busy.set(true);
    const applied = await happeningChoose(
      active.entry.nodeName,
      row.optionIndex,
    );
    this.busy.set(false);
    if (applied?.outcome !== 'ok') return;

    if (applied.result?.happeningId) {
      ffModalClose('happening-choice');
      return;
    }
    this.chosen.set({ optionIndex: row.optionIndex, applied });
  }

  public engageFollowUp(): void {
    const active = this.active();
    if (active) happeningEngageForced(active.entry);
  }
}
