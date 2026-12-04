import {
  afterNextRender,
  type AnimationCallbackEvent,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { ScreenLoadingBackdropComponent } from '@components/screen-loading-backdrop/screen-loading-backdrop.component';
import {
  FFAtlasAnimationComponent,
  FFBarProgressComponent,
} from '@felfhenor/ui';
import { LOADING_HERO_CYCLE_MS } from '@helpers/config';
import { getEntriesByType } from '@helpers/content/content';
import { isMotionReduced } from '@helpers/engine/motion';
import { languageChoice } from '@helpers/i18n/i18n-language';
import { rngChoice, rngChoiceOther, rngRandom } from '@helpers/rng';
import type { JobContent } from '@interfaces';
import { AnimationService } from '@services/animation.service';
import { ContentService } from '@services/content.service';
import { LoadingService } from '@services/loading.service';
import { ModsService } from '@services/mods.service';

@Component({
  selector: 'app-screen-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFAtlasAnimationComponent,
    FFBarProgressComponent,
    ScreenLoadingBackdropComponent,
  ],
  templateUrl: './screen-loading.component.html',
})
export class ScreenLoadingComponent {
  protected anim = inject(AnimationService);
  protected loadingService = inject(LoadingService);
  private contentService = inject(ContentService);
  private modsService = inject(ModsService);

  private heroEl = viewChild.required<ElementRef<HTMLElement>>('hero');

  // Its own stream, so boot time can't shift the gameplay rolls.
  private rng = rngRandom();

  // A mod language lands only after the mods load, so English would flash until then.
  protected hasLoadedI18n = computed(
    () =>
      this.contentService.hasLoadedI18n() &&
      (languageChoice().source !== 'mod' || this.modsService.hasLoaded()),
  );

  // Waits for the decoded sheets so the first hero never pops in over a blank frame.
  private jobs = computed(() =>
    this.contentService.hasLoadedData() && this.contentService.hasLoadedArt()
      ? getEntriesByType<JobContent>('job')
      : [],
  );

  protected heroJob = linkedSignal<JobContent | undefined>(() =>
    this.jobs().length > 0 ? rngChoice(this.jobs(), this.rng) : undefined,
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    const cycleTimer = setInterval(() => {
      const current = this.heroJob();
      if (current)
        this.heroJob.set(rngChoiceOther(this.jobs(), current, this.rng));
    }, LOADING_HERO_CYCLE_MS);

    afterNextRender(() => {
      if (isMotionReduced()) return;
      const bob = this.anim.bob(this.heroEl().nativeElement);
      destroyRef.onDestroy(() => bob.cancel());
    });

    destroyRef.onDestroy(() => clearInterval(cycleTimer));
  }

  protected onHeroEnter(event: AnimationCallbackEvent): void {
    if (!isMotionReduced()) this.anim.iconSwapIn(event.target);
  }

  protected onHeroLeave(event: AnimationCallbackEvent): void {
    if (isMotionReduced()) {
      event.animationComplete();
      return;
    }

    this.anim.iconSwapOut(event.target).finished.then(
      () => event.animationComplete(),
      () => event.animationComplete(),
    );
  }
}
