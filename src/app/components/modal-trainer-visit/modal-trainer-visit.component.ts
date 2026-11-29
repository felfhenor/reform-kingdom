import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { TPipe } from '@pipes/t.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { FF_GAMEPAD_PRIORITY } from '@ff/input/ff-gamepad-priority';
import { FFFocusOnChangeDirective } from '@ff/focus/ff-focus-on-change.directive';
import { FFFocusRowDirective } from '@ff/focus/ff-focus-row.directive';
import { FFButtonComponent } from '@ff/components/button/button.component';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { IconJobComponent } from '@components/icon-job/icon-job.component';
import { LabelJobComponent } from '@components/label-job/label-job.component';
import { FFModalComponent } from '@ff/components/modal/modal.component';
import { RowCurrencyCostComponent } from '@components/row-currency-cost/row-currency-cost.component';
import { RowTrainerTeachingComponent } from '@components/row-trainer-teaching/row-trainer-teaching.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import { FFListRowDirective } from '@ff/controls/ff-list-row.directive';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { getEntry } from '@helpers/content/content';
import { activeTrainerNode } from '@helpers/engine/ui';
import { worldPartyState } from '@helpers/state-game';
import { isPartyAtTrainer } from '@helpers/trainer/trainer';
import { characterSkillPreviewContext } from '@helpers/hero/skill-modifier.ui';
import { trainerTeach, trainerVisitRows } from '@helpers/trainer/trainer.ui';
import { worldNodeTrainer } from '@helpers/world-node/world-nodes';
import type {
  Character,
  CharacterId,
  JobContent,
  TrainerTeachingRow,
} from '@interfaces';

@Component({
  selector: 'app-modal-trainer-visit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    ContentNamePipe,
    FFFocusOnChangeDirective,
    FFFocusRowDirective,
    FFButtonComponent,
    LabelJobComponent,
    IconJobComponent,
    FFModalComponent,
    RowCurrencyCostComponent,
    RowTrainerTeachingComponent,
    FFListRowDirective,
    FFSfxDirective,
    FFSlotIconBlankComponent,
    FFBlankSlateComponent,
  ],
  templateUrl: './modal-trainer-visit.component.html',
})
export class ModalTrainerVisitComponent {
  // Above the modal's own B close, so B leaves the teachings list first.
  protected readonly stepBackPriority = FF_GAMEPAD_PRIORITY.modal + 1;

  private selectedCharacterId = signal<CharacterId | undefined>(undefined);

  // Counts picks, not changes, so A on the hero already shown still moves focus into the teachings.
  protected heroPicks = signal(0);

  public trainer = computed(() => {
    const entry = activeTrainerNode();
    return entry ? worldNodeTrainer(entry) : undefined;
  });

  public party = computed(() => worldPartyState());

  public selectedCharacter = computed<Character | undefined>(
    () =>
      this.party().find((c) => c.id === this.selectedCharacterId()) ??
      this.party()[0],
  );

  public skillContext = computed(() => {
    const character = this.selectedCharacter();
    return character ? characterSkillPreviewContext(character) : undefined;
  });

  public selectedJobName = computed(() => {
    const character = this.selectedCharacter();
    const job = character ? this.jobFor(character) : undefined;
    return job ? contentName(job) : t('modalTrainerVisit.hero');
  });

  public isAtTrainer = computed(() => {
    const trainer = this.trainer();
    return !!trainer && isPartyAtTrainer(trainer.id);
  });

  public rows = computed<TrainerTeachingRow[]>(() => {
    const trainer = this.trainer();
    const character = this.selectedCharacter();
    return trainer && character ? trainerVisitRows(trainer, character) : [];
  });

  public jobFor(character: Character): JobContent | undefined {
    return getEntry<JobContent>(character.jobId);
  }

  public selectCharacter(character: Character): void {
    this.selectedCharacterId.set(character.id);
    this.heroPicks.update((picks) => picks + 1);
  }

  public canTrain(row: TrainerTeachingRow): boolean {
    return (
      this.isAtTrainer() && row.availability === 'Available' && row.canAfford
    );
  }

  public train(row: TrainerTeachingRow): void {
    const trainer = this.trainer();
    const character = this.selectedCharacter();
    if (!trainer || !character) return;

    trainerTeach(trainer, character.id, row.teaching.id);
  }
}
