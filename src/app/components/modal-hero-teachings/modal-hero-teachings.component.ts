import { FFTabDirective } from '@ff/controls/ff-tab.directive';
import { FFTabsDirective } from '@ff/controls/ff-tabs.directive';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  linkedSignal,
  untracked,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { IconJobComponent } from '@components/icon-job/icon-job.component';
import { LabelJobComponent } from '@components/label-job/label-job.component';
import { FFModalComponent } from '@ff/components/modal/modal.component';
import { RowCurrencyCostComponent } from '@components/row-currency-cost/row-currency-cost.component';
import { RowTrainerTeachingComponent } from '@components/row-trainer-teaching/row-trainer-teaching.component';
import { heroTeachingsModalCharacterId } from '@helpers/engine/ui';
import { characterSkillPreviewContext } from '@helpers/hero/skill-modifier.ui';
import { worldPartyState } from '@helpers/state-game';
import {
  characterTeachingJobTabs,
  characterTeachingRows,
} from '@helpers/trainer/trainer.ui';
import type { JobId, TrainerTeachingRow } from '@interfaces';
import { sumBy } from 'es-toolkit/compat';
import { FFBadgeCountComponent } from '@ff/components/badge-count/badge-count.component';

@Component({
  selector: 'app-modal-hero-teachings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFTabsDirective,
    FFTabDirective,
    FFButtonComponent,
    FFBadgeCountComponent,
    TPipe,
    ContentNamePipe,
    LabelJobComponent,
    FFBlankSlateComponent,
    IconJobComponent,
    FFModalComponent,
    RowTrainerTeachingComponent,
    RowCurrencyCostComponent,
  ],
  templateUrl: './modal-hero-teachings.component.html',
})
export class ModalHeroTeachingsComponent {
  public character = computed(() =>
    worldPartyState().find((c) => c.id === heroTeachingsModalCharacterId()),
  );

  public skillContext = computed(() => {
    const character = this.character();
    return character ? characterSkillPreviewContext(character) : undefined;
  });

  // Keyed on primitives (and the computation untracked) so hp/xp/gear updates don't snap the tab back.
  private heroJobKey = computed(() => {
    const character = this.character();
    return character ? `${character.id}:${character.jobId}` : undefined;
  });

  // Resets to the hero's current job whenever a different hero (or job) is shown.
  public selectedJobId = linkedSignal<string | undefined, JobId | undefined>({
    source: this.heroJobKey,
    computation: () => untracked(() => this.character()?.jobId),
  });

  public tabs = computed(() => {
    const character = this.character();
    return character ? characterTeachingJobTabs(character) : [];
  });

  public selectedJob = computed(
    () => this.tabs().find((tab) => tab.job.id === this.selectedJobId())?.job,
  );

  public rows = computed<TrainerTeachingRow[]>(() => {
    const character = this.character();
    const jobId = this.selectedJobId();
    return character && jobId ? characterTeachingRows(character, jobId) : [];
  });

  public learnedTotal = computed(() =>
    sumBy(this.tabs(), (tab) => tab.learned),
  );
  public teachingTotal = computed(() => sumBy(this.tabs(), (tab) => tab.total));

  public selectJob(jobId: JobId): void {
    this.selectedJobId.set(jobId);
  }
}
