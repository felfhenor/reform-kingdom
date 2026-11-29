import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import type { AnimationCallbackEvent } from '@angular/core';
import { combatManualOverlayVisible } from '@helpers/combat/combat-manual.ui';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import type { Event } from '@angular/router';
import { NavigationEnd, Router } from '@angular/router';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { FFFocusScopeDirective } from '@ff/focus/ff-focus-scope.directive';
import { ffGamepadOn } from '@ff/input/ff-gamepad-on';
import type { FFGamepadAction } from '@ff/interfaces/ff-input';
import { FF_GAMEPAD_PRIORITY } from '@ff/input/ff-gamepad-priority';
import { gameloopShouldRun } from '@helpers/gameloop';
import {
  activeTutorialStepView,
  tutorialAdvance,
  tutorialCheckAutoTrigger,
  tutorialIgnoreActive,
  tutorialSkip,
  tutorialRestoreActiveTarget,
  tutorialTargetRect,
} from '@helpers/tutorial/tutorial-engine.ui';
import type { TutorialId } from '@interfaces';
import { AnimationService } from '@services/animation.service';
import { LoadingService } from '@services/loading.service';
import { clamp } from 'es-toolkit/compat';

function stepKey(tutorialId: TutorialId, stepIndex: number): string {
  return `${tutorialId}:${stepIndex}`;
}

const CALLOUT_WIDTH = 320;
const CALLOUT_HEIGHT_ESTIMATE = 160;
const CALLOUT_GAP = 12;
// Every step (not just the first) waits this long before rendering - a target's position can be measured before its page/layout has fully settled, and nothing else re-measures it later.
const STEP_SETTLE_DELAY_MS = 250;

const BLOCKED_ACTIONS: FFGamepadAction[] = [
  'tabPrev',
  'tabNext',
  'pause',
  'rightStick',
  'subPrev',
  'subNext',
  'context',
  'details',
];

@Component({
  selector: 'app-tutorial-overlay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, FFButtonComponent, FFFocusScopeDirective],
  host: {
    '(window:resize)': 'bumpResizeTick()',
    '(window:scroll)': 'bumpResizeTick()',
  },
  templateUrl: './tutorial-overlay.component.html',
  styleUrl: './tutorial-overlay.component.scss',
})
export class TutorialOverlayComponent {
  private router = inject(Router);
  private loadingService = inject(LoadingService);
  private anim = inject(AnimationService);

  private resizeTick = signal(0);

  // Router-driven so this reacts precisely on navigation, including into `/game` - never true on the title screen.
  private isInGameRoute = signal(gameloopShouldRun());

  // Only the step that's been active for STEP_SETTLE_DELAY_MS is shown
  private settledStepKey = signal<string | undefined>(undefined);

  protected readonly gamepadPriority = FF_GAMEPAD_PRIORITY.tutorial;

  // Same "loading screen done" signal app.component.html uses - without it, a fresh load can flicker the overlay in while content is still loading.
  private isGameReady = computed(
    () => this.isInGameRoute() && this.loadingService.isReady(),
  );

  private rawStepView = computed(() =>
    this.isGameReady() ? activeTutorialStepView() : undefined,
  );

  public stepView = computed(() => {
    const raw = this.rawStepView();
    if (!raw) return undefined;
    return stepKey(raw.tutorial.id, raw.stepIndex) === this.settledStepKey()
      ? raw
      : undefined;
  });

  public targetRect = computed(() => {
    this.resizeTick();
    const targetKey = this.stepView()?.step.targetKey;
    return targetKey ? tutorialTargetRect(targetKey) : undefined;
  });

  // Targeted steps wait indefinitely (no timeout fallback) rather than showing a dimmed screen with no highlight before the target resolves - targets that depend on UI state are kept on screen by their step's prepare.
  // The combat orders overlay would sit under the dimming frames and stop taking clicks.
  public isReadyToRender = computed(() => {
    const view = this.stepView();
    if (!view || combatManualOverlayVisible()) return false;
    return !view.step.targetKey || !!this.targetRect();
  });

  public calloutPosition = computed(() => {
    const rect = this.targetRect();
    if (!rect) return undefined;

    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow > CALLOUT_HEIGHT_ESTIMATE + CALLOUT_GAP
        ? rect.bottom + CALLOUT_GAP
        : Math.max(
            rect.top - CALLOUT_HEIGHT_ESTIMATE - CALLOUT_GAP,
            CALLOUT_GAP,
          );
    const left = clamp(
      rect.left,
      CALLOUT_GAP,
      window.innerWidth - CALLOUT_WIDTH - CALLOUT_GAP,
    );

    return { top, left };
  });

  protected nextLabel = computed(() => {
    const view = this.stepView();
    return view?.stepIndex === (view?.totalSteps ?? 0) - 1
      ? t('gamepad.done')
      : t('gamepad.next');
  });

  constructor() {
    this.router.events.subscribe((event: Event) => {
      if (!(event instanceof NavigationEnd)) return;
      this.isInGameRoute.set(event.url.includes('/game'));
    });

    effect(() => {
      if (!this.isGameReady()) return;
      tutorialCheckAutoTrigger();
    });

    effect(() => {
      if (!this.isGameReady()) return;
      tutorialRestoreActiveTarget();
    });

    // Restarts the settle timer whenever the raw (unsettled) step changes - new tutorial, new step, or a different one picked via the corner icon.
    effect((onCleanup) => {
      const raw = this.rawStepView();
      if (!raw) {
        this.settledStepKey.set(undefined);
        return;
      }

      const key = stepKey(raw.tutorial.id, raw.stepIndex);
      const timeoutId = setTimeout(
        () => this.settledStepKey.set(key),
        STEP_SETTLE_DELAY_MS,
      );
      onCleanup(() => clearTimeout(timeoutId));
    });

    this.bindGamepad();
  }

  private bindGamepad(): void {
    const whileShown = {
      priority: FF_GAMEPAD_PRIORITY.tutorial,
      enabled: () => this.isReadyToRender(),
    };
    BLOCKED_ACTIONS.forEach((action) =>
      ffGamepadOn(action, () => undefined, whileShown),
    );

    // Single-step tutorials have no Skip button, so B closes them instead.
    ffGamepadOn('back', () => this.next(), {
      ...whileShown,
      enabled: () =>
        this.isReadyToRender() && this.stepView()?.totalSteps === 1,
      label: () => t('gamepad.close'),
    });
  }

  public onBackdropEnter(event: AnimationCallbackEvent): void {
    this.anim.fadeIn(event.target, 220);
  }

  public onBackdropLeave(event: AnimationCallbackEvent): void {
    this.anim
      .fadeOut(event.target, 150)
      .then(() => event.animationComplete())
      .catch(() => event.animationComplete());
  }

  public onCalloutEnter(event: AnimationCallbackEvent): void {
    this.anim.slideIn(event.target);
  }

  public bumpResizeTick(): void {
    this.resizeTick.update((v) => v + 1);
  }

  public next(): void {
    void tutorialAdvance();
  }

  public skip(): void {
    void tutorialSkip();
  }

  public ignore(): void {
    void tutorialIgnoreActive();
  }
}
