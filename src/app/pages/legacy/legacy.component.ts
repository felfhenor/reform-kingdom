import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import {
  durationPartText,
  ticksToDurationParts,
} from '@helpers/engine/timer.ui';
import { TPluralPipe } from '@pipes/t-plural.pipe';
import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { IconJobComponent } from '@components/icon-job/icon-job.component';
import { FFFadeInDirective } from '@ff/motion/ff-fade-in.directive';
import { FFListRowDirective } from '@ff/controls/ff-list-row.directive';
import { getEntry } from '@helpers/content/content';
import { legacy } from '@helpers/legacy/legacy';
import { legacyRunScore } from '@helpers/legacy/legacy-score.ui';
import { legacyRunOutcomeTitle } from '@helpers/legacy/legacy.ui';
import { modsAffectGameplay } from '@helpers/mod/mod-registry';
import { modsListLabel } from '@helpers/mod/mod-registry.ui';
import { TippyDirective } from '@ngneat/helipopper';
import type { GameId, JobContent } from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

@Component({
  selector: 'app-legacy',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    TPipe,
    TPluralPipe,
    FFBlankSlateComponent,
    ButtonKingdomBackComponent,
    DatePipe,
    DecimalPipe,
    IconJobComponent,
    FFListRowDirective,
    NgTemplateOutlet,
    TippyDirective,
  ],
  hostDirectives: [FFFadeInDirective],
  host: { class: 'block' },
  templateUrl: './legacy.component.html',
})
export class LegacyComponent {
  private router = inject(Router);

  public readonly durationPartText = durationPartText;

  public runs = computed(() =>
    sortBy(legacy().runs, (run) => -run.endedAt).map((run) => ({
      id: run.id,
      title: legacyRunOutcomeTitle(run.outcome),
      endedAt: run.endedAt,
      playTime: ticksToDurationParts(run.ticks),
      edictCount: run.edicts.length,
      score: legacyRunScore(run).total,
      modsLabel: modsAffectGameplay(run.mods)
        ? modsListLabel(run.mods ?? [])
        : undefined,
      jobs: run.party.map((hero) => getEntry<JobContent>(hero.jobId)),
    })),
  );

  public openRun(id: GameId): void {
    void this.router.navigate(['/summary', id]);
  }

  public goHome = (): void => {
    void this.router.navigate(['/']);
  };
}
