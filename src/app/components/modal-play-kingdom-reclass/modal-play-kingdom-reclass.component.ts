import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { ContentShorthandPipe } from '@pipes/content-shorthand.pipe';
import { contentName } from '@helpers/i18n/i18n-content';
import { FFSelectDirective } from '@ff/controls/ff-select.directive';
import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  signal,
  untracked,
} from '@angular/core';
import {
  applyEach,
  form,
  FormField,
  required,
  schema,
} from '@angular/forms/signals';
import { CurrencyCostComponent } from '@components/currency-cost/currency-cost';
import { IconJobComponent } from '@components/icon-job/icon-job.component';
import { LabelJobComponent } from '@components/label-job/label-job.component';
import { FFModalComponent } from '@ff/components/modal/modal.component';
import { getEntry } from '@helpers/content/content';
import { ffModalIsOpen } from '@ff/modal/ff-modal-stack';
import {
  characterReclassCost,
  charactersReclass,
} from '@helpers/hero/character-reclass';
import {
  characterJobLevel,
  getUnlockedJobs,
  jobIdsShared,
} from '@helpers/hero/job';
import {
  characterCurrentRegalia,
  regaliaMatchesCharacter,
} from '@helpers/hero/regalia';
import {
  globalEffectSumsState,
  regaliasState,
  worldPartyState,
} from '@helpers/state-game';
import { goldCoinId, hasGold } from '@helpers/item/materials';
import type {
  Character,
  CharacterReclassPick,
  JobContent,
  JobId,
} from '@interfaces';
import {
  NgLabelTemplateDirective,
  NgOptionTemplateDirective,
  NgSelectComponent,
} from '@ng-select/ng-select';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';
import { sortBy, sum } from 'es-toolkit/compat';

type ReclassPick = {
  jobId: JobId;
};

const reclassPickSchema = schema<ReclassPick>((pick) => {
  required(pick.jobId);
});

@Component({
  selector: 'app-modal-play-kingdom-reclass',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    TPipe,
    ContentShorthandPipe,
    FFSelectDirective,
    LabelJobComponent,
    FFModalComponent,
    IconJobComponent,
    CurrencyCostComponent,
    NgSelectComponent,
    NgOptionTemplateDirective,
    NgLabelTemplateDirective,
    FormField,
    DecimalPipe,
    SweetAlert2Module,
  ],
  templateUrl: './modal-play-kingdom-reclass.component.html',
})
export class ModalPlayKingdomReclassComponent {
  private picksModel = signal<ReclassPick[]>([]);

  public reclassForm = form(this.picksModel, (picks) => {
    applyEach(picks, reclassPickSchema);
  });

  public goldItemId = goldCoinId();

  public isVisible = computed(() => ffModalIsOpen('reclass-heroes'));
  public party = computed(() => worldPartyState());

  public unlockedJobs = computed(() =>
    sortBy(getUnlockedJobs(), (job) => contentName(job)),
  );

  public hasChanges = computed(() =>
    this.picksModel().some(
      (pick, index) => pick.jobId !== this.party()[index]?.jobId,
    ),
  );

  // Reclassing back reloads the saved regalia, so unsaved edits to the outgoing one would be undone.
  public unsavedRegaliaNames = computed(() =>
    this.picksModel().map((pick, index) => {
      const character = this.party()[index];
      if (!character || pick.jobId === character.jobId) return undefined;

      const regalia = characterCurrentRegalia(
        regaliasState().entries,
        character,
      );
      return regalia && !regaliaMatchesCharacter(regalia, character)
        ? regalia.name
        : undefined;
    }),
  );

  public hasUnsavedRegalias = computed(() =>
    this.unsavedRegaliaNames().some((name) => !!name),
  );

  public totalReclassCost = computed(() =>
    sum(
      this.picksModel().map((pick, index) => {
        const character = this.party()[index];
        if (!character || pick.jobId === character.jobId) return 0;
        return characterReclassCost(character, pick.jobId);
      }),
    ),
  );

  public canAffordReclass = computed(() => hasGold(this.totalReclassCost()));

  public breaksSharedClass = computed(
    () =>
      globalEffectSumsState().partySharesClass &&
      !jobIdsShared(this.picksModel().map((pick) => pick.jobId)),
  );

  constructor() {
    // Reseed the pickers from the live party each time the modal is opened.
    effect(() => {
      if (!this.isVisible()) return;

      untracked(() => {
        this.picksModel.set(
          this.party().map((character) => ({ jobId: character.jobId })),
        );
      });
    });
  }

  public jobFor(jobId: JobId): JobContent | undefined {
    return getEntry<JobContent>(jobId);
  }

  public applyReclassAll(): void {
    const party = this.party();

    const picks = this.picksModel()
      .map((pick, index) => {
        const character = party[index];
        if (!character || pick.jobId === character.jobId) return undefined;
        return { characterId: character.id, jobId: pick.jobId };
      })
      .filter((pick): pick is CharacterReclassPick => !!pick);

    charactersReclass(picks);
  }

  public jobLevelForHero(hero: Character, job: JobId): number {
    return characterJobLevel(hero, job);
  }
}
