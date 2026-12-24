import { DecimalPipe } from '@angular/common';
import type { AnimationCallbackEvent, OnInit } from '@angular/core';
import { Component, computed, effect, inject, signal } from '@angular/core';
import {
  apply,
  applyEach,
  form,
  FormField,
  hidden,
  maxLength,
  minLength,
  required,
  schema,
} from '@angular/forms/signals';
import { Router } from '@angular/router';
import { IconJobComponent } from '@components/icon-job/icon-job.component';
import { RowEdictComponent } from '@components/row-edict/row-edict.component';
import { SlotEdictComponent } from '@components/slot-edict/slot-edict.component';
import {
  FFAlertComponent,
  FFBadgeCountComponent,
  FFBlankSlateComponent,
  FFButtonComponent,
  FFFocusRowDirective,
  FFListReflowDirective,
  FFScrollFadeDirective,
  FFSelectDirective,
  FFTabDirective,
  FFTabsDirective,
  FFTriggerTabsDirective,
} from '@felfhenor/ui';
import { PARTY_SIZE_MAX, RUN_SEED_MAX_LENGTH } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import {
  edictIsBlocked,
  edictScoreMultiplier,
  edictsFragmentTotal,
  edictsPartySize,
  edictsPickable,
  edictsSanitized,
} from '@helpers/edict/edict';
import {
  edictKindGroupLabel,
  edictsSet,
  edictsTrackRun,
} from '@helpers/edict/edict.ui';
import { discordSetStatus } from '@helpers/engine/discord';
import { gameReset, gameStart } from '@helpers/game-init';
import { globalEffectSumsOf } from '@helpers/hero/global-effect-state';
import { heroNamesPick } from '@helpers/hero/hero-names.ui';
import { getUnlockedJobs, jobIdsShared } from '@helpers/hero/job';
import { createCharacter, setParty } from '@helpers/hero/party';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import {
  legacyClearedEdictIds,
  legacyClearedEdictsCopyToRun,
  legacyHasCompletedRun,
} from '@helpers/legacy/legacy.ui';
import { titleCrawlQueue } from '@helpers/lore/title-crawl.ui';
import { rngChoiceIdentifiable, rngSeedCode } from '@helpers/rng';
import { isSetup } from '@helpers/setup';
import { setupRunSeedSet } from '@helpers/setup.ui';
import { setOption } from '@helpers/state-options';
import type {
  EdictContent,
  EdictId,
  EdictKind,
  JobContent,
  JobId,
} from '@interfaces';
import {
  NgLabelTemplateDirective,
  NgOptionTemplateDirective,
  NgSelectComponent,
} from '@ng-select/ng-select';
import { ContentDescriptionPipe } from '@pipes/content-description.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { ContentShorthandPipe } from '@pipes/content-shorthand.pipe';
import { TPipe } from '@pipes/t.pipe';
import { TPluralPipe } from '@pipes/t-plural.pipe';
import { AnimationService } from '@services/animation.service';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';
import { sortBy, uniq } from 'es-toolkit/compat';

const STARTING_JOB_NAMES = ['Warrior', 'Magician', 'Healer', 'Ranger'];

type HeroPick = {
  name: string;
  jobId: JobId;
};

const heroPickSchema = schema<HeroPick>((hero) => {
  minLength(hero.name, 1);
  maxLength(hero.name, 20);
  required(hero.name);
  required(hero.jobId);
});

@Component({
  imports: [
    TPipe,
    TPluralPipe,
    ContentNamePipe,
    ContentShorthandPipe,
    ContentDescriptionPipe,
    FFButtonComponent,
    FFSelectDirective,
    SweetAlert2Module,
    IconJobComponent,
    NgSelectComponent,
    NgOptionTemplateDirective,
    NgLabelTemplateDirective,
    FormField,
    FFBlankSlateComponent,
    RowEdictComponent,
    SlotEdictComponent,
    DecimalPipe,
    FFListReflowDirective,
    FFFocusRowDirective,
    FFAlertComponent,
    FFBadgeCountComponent,
    FFScrollFadeDirective,
    FFTabDirective,
    FFTabsDirective,
    FFTriggerTabsDirective,
  ],
  templateUrl: './game-setup-world.component.html',
  styleUrl: './game-setup-world.component.scss',
})
export class GameSetupWorldComponent implements OnInit {
  private router = inject(Router);
  private anim = inject(AnimationService);

  private heroesModel = signal<HeroPick[]>(
    heroNamesPick(PARTY_SIZE_MAX).map((name) => ({
      name,
      jobId: '' as JobId,
    })),
  );

  public pickedEdictIds = signal<EdictId[]>([]);
  public edictTab = signal<EdictKind | undefined>(undefined);
  public seed = signal(rngSeedCode());
  public starting = signal(false);
  public readonly seedMaxLength = RUN_SEED_MAX_LENGTH;

  public partyForm = form(this.heroesModel, (heroes) => {
    applyEach(heroes, (hero) => {
      apply(hero, heroPickSchema);
      hidden(hero, { when: ({ index }) => index() >= this.partySize() });
    });
  });

  public unlockedJobs = computed(() =>
    sortBy(getUnlockedJobs(), (job) => contentName(job)),
  );
  private clearedEdictIds = computed(() => legacyClearedEdictIds());
  public showFirstRunWarning = computed(
    () => this.pickedEdictIds().length > 0 && !legacyHasCompletedRun(),
  );

  public pickableEdicts = computed(() => edictsPickable());
  public pickedEdicts = computed(() =>
    this.pickedEdictIds().flatMap((id) => {
      const edict = this.pickableEdicts().find((entry) => entry.id === id);
      return edict ? [edict] : [];
    }),
  );
  public edictGroups = computed(() =>
    sortBy(
      uniq(this.pickableEdicts().map((edict) => edict.kind)).map((kind) => ({
        kind,
        label: edictKindGroupLabel(kind),
        edicts: this.pickableEdicts().filter((edict) => edict.kind === kind),
        pickedCount: this.pickedEdicts().filter((edict) => edict.kind === kind)
          .length,
      })),
      (g) => g.label,
    ),
  );
  public activeEdictGroup = computed(() => {
    const groups = this.edictGroups();
    return groups.find((g) => g.kind === this.edictTab()) ?? groups.at(0);
  });
  public fragmentTotal = computed(() =>
    edictsFragmentTotal(this.pickedEdicts()),
  );
  public scoreMultiplier = computed(() =>
    edictScoreMultiplier(this.fragmentTotal()),
  );

  private partySharesClass = computed(
    () =>
      globalEffectSumsOf(
        this.pickedEdicts().flatMap((edict) => edict.effects ?? []),
      ).partySharesClass,
  );
  public partySize = computed(() => edictsPartySize(this.pickedEdicts()));
  public emptySeats = computed(() =>
    Array.from({ length: PARTY_SIZE_MAX - this.partySize() }, (_, i) => i),
  );
  private seatedHeroes = computed(() =>
    this.heroesModel().slice(0, this.partySize()),
  );
  public partyBreaksSharedClass = computed(
    () =>
      this.partySharesClass() &&
      !jobIdsShared(this.seatedHeroes().map((hero) => hero.jobId)),
  );

  public startBlocked = computed(() => {
    if (
      this.partyForm().invalid() ||
      this.seatedHeroes().some((hero) => hero.name.trim().length === 0)
    ) {
      return t('gameSetupWorld.everyHeroNeedsName');
    }
    return this.partyBreaksSharedClass()
      ? t('gameSetupWorld.yourEdictsRequireEvery')
      : undefined;
  });

  constructor() {
    // Job content loads asynchronously; backfill the starting job once it arrives.
    effect(() => {
      const jobs = this.unlockedJobs();
      if (jobs.length === 0) return;

      this.heroesModel.update((heroes) =>
        heroes.map((hero, index) =>
          hero.jobId
            ? hero
            : {
                ...hero,
                jobId:
                  jobs.find((job) => job.name === STARTING_JOB_NAMES[index])
                    ?.id ?? jobs[0].id,
              },
        ),
      );
    });
  }

  ngOnInit() {
    discordSetStatus({ activity: { kind: 'NewGame' } });
  }

  public jobFor(jobId: JobId): JobContent | undefined {
    return getEntry<JobContent>(jobId);
  }

  public isEdictPicked(edict: EdictContent): boolean {
    return this.pickedEdictIds().includes(edict.id);
  }

  public isEdictCleared(edict: EdictContent): boolean {
    return this.clearedEdictIds().includes(edict.id);
  }

  public isEdictBlocked(edict: EdictContent): boolean {
    return edictIsBlocked(edict, this.pickedEdicts());
  }

  public onFadeEnter(event: AnimationCallbackEvent): void {
    this.anim.fadeIn(event.target);
  }

  public onFadeLeave(event: AnimationCallbackEvent): void {
    this.anim
      .fadeOut(event.target)
      .then(() => event.animationComplete())
      .catch(() => event.animationComplete());
  }

  public toggleEdict(edict: EdictContent): void {
    if (this.isEdictBlocked(edict)) return;

    const picked = this.pickedEdictIds();
    const next = picked.includes(edict.id)
      ? picked.filter((id) => id !== edict.id)
      : [...picked, edict.id];
    this.pickedEdictIds.set(edictsSanitized(next));
  }

  public randomize() {
    const jobs = this.unlockedJobs();
    if (jobs.length === 0) return;

    const names = heroNamesPick(PARTY_SIZE_MAX);
    const sharedJob = rngChoiceIdentifiable(jobs);

    this.heroesModel.update((heroes) =>
      heroes.map((hero, i) => ({
        ...hero,
        name: names[i],
        jobId: ((this.partySharesClass()
          ? sharedJob
          : rngChoiceIdentifiable(jobs)) ?? hero.jobId) as JobId,
      })),
    );
  }

  public rerollSeed(): void {
    this.seed.set(rngSeedCode());
  }

  public async createWorld() {
    if (this.startBlocked() || this.starting()) return;
    this.starting.set(true);

    // Starting a game without answering the consent prompt counts as declining it.
    setOption('analyticsOptInDismissed', true);

    // Reset first: hero stats read the run's edicts, which must not be the previous run's.
    gameReset();
    await setupRunSeedSet(this.seed());
    await edictsSet(this.pickedEdictIds());
    await legacyClearedEdictsCopyToRun();
    const party = this.seatedHeroes().map((hero) =>
      createCharacter(hero.name.trim(), hero.jobId),
    );
    setParty(party);
    await titleCrawlQueue();
    await gameStart();
    if (isSetup()) edictsTrackRun();

    await this.router.navigate(['/game']);
  }
}
