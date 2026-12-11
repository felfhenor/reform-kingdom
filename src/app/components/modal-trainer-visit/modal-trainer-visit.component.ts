import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';
import { IconJobComponent } from '@components/icon-job/icon-job.component';
import { LabelJobComponent } from '@components/label-job/label-job.component';
import { RowCurrencyCostComponent } from '@components/row-currency-cost/row-currency-cost.component';
import { RowNpcPortraitComponent } from '@components/row-npc-portrait/row-npc-portrait.component';
import { RowTrainerTeachingComponent } from '@components/row-trainer-teaching/row-trainer-teaching.component';
import {
  FF_GAMEPAD_PRIORITY,
  FFBlankSlateComponent,
  FFButtonComponent,
  FFFocusOnChangeDirective,
  FFFocusRowDirective,
  FFListRowDirective,
  FFModalComponent,
  FFSlotIconBlankComponent,
} from '@felfhenor/ui';
import { getEntry } from '@helpers/content/content';
import { activeTrainerNode } from '@helpers/engine/ui';
import { characterSkillPreviewContext } from '@helpers/hero/skill-modifier.ui';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { worldPartyState } from '@helpers/state-game';
import { isPartyAtTrainer } from '@helpers/trainer/trainer';
import { trainerTeach, trainerVisitRows } from '@helpers/trainer/trainer.ui';
import { worldNodeTrainer } from '@helpers/world-node/world-nodes';
import type {
  Character,
  CharacterId,
  JobContent,
  TrainerTeachingRow,
} from '@interfaces';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-modal-trainer-visit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    RowNpcPortraitComponent,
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

  public entry = activeTrainerNode;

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

    void trainerTeach(trainer, character.id, row.teaching.id);
  }
}
