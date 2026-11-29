import { formatNumber } from '@angular/common';
import { inject, Injectable, LOCALE_ID } from '@angular/core';
import { FF_REDUCED_MOTION } from '@ff/input/ff-tokens';
import { animate, type DOMTarget, type JSAnimation } from 'animejs';

// CSS equivalents of anime's outBack/inQuad/inOutSine, for native WAAPI.
const EASE_OUT_BACK = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const EASE_IN_QUAD = 'cubic-bezier(0.11, 0, 0.5, 0)';
const EASE_IN_OUT_SINE = 'cubic-bezier(0.37, 0, 0.63, 1)';

function gridDistance(
  index: number,
  cols: number,
  from: { x: number; y: number },
): number {
  return Math.hypot((index % cols) - from.x, Math.floor(index / cols) - from.y);
}

@Injectable({
  providedIn: 'root',
})
export class FFMotionService {
  private locale = inject(LOCALE_ID);
  private reducedMotion = inject(FF_REDUCED_MOTION);
  // Angular can fire a leave handler several times for one element; restarting from opacity 1 would undo the fade.
  private fadingOut = new WeakMap<Element, JSAnimation>();

  popIn(target: Element): JSAnimation {
    return animate(target as DOMTarget, {
      opacity: [0, 0.85],
      ...this.motion({ scale: [0.8, 1] }),
      duration: 220,
      ease: 'outBack',
    });
  }

  fadeOut(target: Element, duration = 250): JSAnimation {
    const running = this.fadingOut.get(target);
    if (running) return running;

    const anim = animate(target as DOMTarget, {
      opacity: [1, 0],
      duration,
      ease: 'inQuad',
    });
    this.fadingOut.set(target, anim);
    anim.then(() => this.fadingOut.delete(target));
    return anim;
  }

  // Slides in from the right edge, for widgets docked on that side; transform is cleared afterwards so it can't become a containing block.
  slideInSide(target: Element, index = 0): JSAnimation {
    const el = target as HTMLElement;
    el.style.opacity = '0';
    const anim = animate(el as DOMTarget, {
      opacity: [0, 1],
      ...this.motion({ translateX: [20, 0] }),
      duration: 240,
      delay: Math.min(index, 8) * 60,
      ease: 'outQuad',
    });
    anim.then(() => {
      el.style.removeProperty('opacity');
      el.style.removeProperty('transform');
    });
    return anim;
  }

  // Slides out then collapses the row's height (offsetting the parent's flex gap) so siblings close up instead of jumping.
  slideOutCollapse(target: Element): JSAnimation {
    const el = target as HTMLElement;
    const height = el.offsetHeight;
    const gap = parseFloat(getComputedStyle(el.parentElement!).rowGap) || 0;
    el.style.overflow = 'hidden';
    return animate(el as DOMTarget, {
      opacity: [1, 0],
      ...this.motion({
        translateX: [0, 24],
        height: { from: height, to: 0, delay: 120, duration: 180 },
        marginBottom: { from: 0, to: -gap, delay: 120, duration: 180 },
      }),
      duration: 200,
      ease: 'inQuad',
    });
  }

  // Collapses the width alongside the fade so siblings in a row close up in step instead of jumping on removal.
  fadeOutCollapseWidth(target: Element, duration = 300): JSAnimation {
    const el = target as HTMLElement;
    el.style.overflow = 'hidden';
    return animate(el as DOMTarget, {
      opacity: [1, 0],
      ...this.motion({ width: [el.offsetWidth, 0] }),
      duration,
      ease: 'inOutQuad',
    });
  }

  // Opacity only and cleared afterwards: a lingering transform would become the containing block for fixed descendants.
  // Opacity is zeroed up front so the target doesn't paint once at full opacity before the first frame.
  fadeIn(target: Element, duration = 300): JSAnimation {
    const el = target as HTMLElement;
    el.style.opacity = '0';
    const anim = animate(el as DOMTarget, {
      opacity: [0, 1],
      duration,
      ease: 'outQuad',
    });
    anim.then(() => el.style.removeProperty('opacity'));
    return anim;
  }

  slideIn(target: Element): JSAnimation {
    return animate(target as DOMTarget, {
      opacity: [0, 1],
      ...this.motion({ translateY: [-8, 0] }),
      duration: 220,
      ease: 'outQuad',
    });
  }

  tweenNumber(
    from: number,
    to: number,
    onUpdate: (value: number) => void,
  ): JSAnimation {
    const target = { value: from };
    return animate(target, {
      value: to,
      duration: 400,
      ease: 'outQuad',
      onUpdate: () => onUpdate(target.value),
    });
  }

  // Spawns a temporary "+N"/"-N" span inside `container` that floats up and fades out, then removes itself.
  floatDelta(container: Element, delta: number): JSAnimation {
    const sign = delta > 0 ? '+' : '-';
    const formatted = formatNumber(Math.abs(delta), this.locale, '1.0-0');
    const colorClass = delta > 0 ? 'text-success' : 'text-error';

    const span = document.createElement('span');
    span.textContent = `${sign}${formatted}`;
    span.className = `absolute left-1/2 -top-1 -translate-x-1/2 text-xs font-bold pointer-events-none whitespace-nowrap ${colorClass}`;
    container.appendChild(span);

    const anim = animate(span, {
      opacity: [1, 0],
      ...this.motion({ translateY: [0, -16] }),
      duration: 900,
      ease: 'outQuad',
    });
    anim.then(() => span.remove());
    return anim;
  }

  // Clones `source`'s visuals into a fixed-position ghost that flies to `target`'s
  // position, then removes itself and signals the "arrival" on `target`: `popIn` fades it up from
  // nothing, `pulse` bounces a target that is already visible.
  flyTo(
    source: Element,
    target: Element,
    arrival: 'popIn' | 'pulse' = 'popIn',
  ): JSAnimation {
    if (this.isReduced()) return this[arrival](target);

    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();

    const ghost = source.cloneNode(true) as HTMLElement;
    ghost.style.position = 'fixed';
    ghost.style.left = `${from.left}px`;
    ghost.style.top = `${from.top}px`;
    ghost.style.width = `${from.width}px`;
    ghost.style.height = `${from.height}px`;
    ghost.style.margin = '0';
    ghost.style.zIndex = '9999';
    ghost.style.pointerEvents = 'none';
    document.body.appendChild(ghost);

    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);

    const anim = animate(ghost, {
      translateX: [0, dx],
      translateY: [0, dy],
      scale: [1, 0.5],
      opacity: [1, 0.7],
      duration: 500,
      ease: 'inOutQuad',
    });
    anim.then(() => {
      ghost.remove();
      this[arrival](target);
    });
    return anim;
  }

  // Bounces `target` without touching opacity - unlike popIn (which fades in from 0),
  // this is for drawing attention to an already-visible element that just changed.
  pulse(target: Element): JSAnimation {
    if (this.isReduced()) return this.goldGlow(target);

    return animate(target as DOMTarget, {
      scale: [
        { to: 0.95, duration: 200, ease: 'outQuad' },
        { to: 1, duration: 250, ease: 'outBack' },
      ],
    });
  }

  goldGlow(target: Element): JSAnimation {
    return animate(target as DOMTarget, {
      boxShadow: [
        '0 0 0 2px rgba(251, 191, 36, 0)',
        '0 0 10px 2px rgba(251, 191, 36, 0.95)',
        '0 0 0 2px rgba(251, 191, 36, 0)',
      ],
      duration: 1200,
      ease: 'outQuad',
    });
  }

  // Plays an element from its old layout position (dx, dy away) to where it now sits, on the compositor.
  reflow(target: Element, dx: number, dy: number): Animation {
    return target.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
      { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  }

  // A lone `from` keyframe fades up to the element's own resting opacity, so dimmed rows don't flash to full and snap back.
  reflowEnter(target: Element): Animation {
    return target.animate([{ opacity: 0, offset: 0 }], {
      duration: 200,
      easing: 'ease-out',
    });
  }

  // Native WAAPI on `transform` runs on the compositor, so it keeps moving through the main-thread stalls of a loading screen (anime's waapi animates a CSS variable instead, which does not).
  // Loops forever, so the caller must cancel it on teardown. Percent translates are relative to the stripe's own width.
  shimmer(target: Element): Animation {
    return target.animate(
      [{ transform: 'translateX(-100%)' }, { transform: 'translateX(300%)' }],
      { duration: 1600, easing: 'ease-in-out', iterations: Infinity },
    );
  }

  dismissOverlay(target: Element): Animation {
    return target.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 400,
      easing: 'ease-in-out',
      fill: 'both',
    });
  }

  // Opacity is zeroed up front so a delayed item doesn't sit visible until its turn.
  staggerIn(target: Element, index: number): JSAnimation {
    (target as HTMLElement).style.opacity = '0';
    return animate(target as DOMTarget, {
      opacity: [0, 1],
      ...this.motion({ translateY: [8, 0] }),
      duration: 220,
      delay: Math.min(index, 8) * 45,
      ease: 'outQuad',
    });
  }

  // The loading-screen animations below are native WAAPI on transform/opacity/filter so they run on the compositor through its main-thread stalls.
  // Backwards fill holds each cell hidden until its stagger delay passes.
  gridReveal(
    targets: HTMLElement[],
    cols: number,
    rows: number,
  ): Promise<unknown> {
    const center = { x: (cols - 1) / 2, y: (rows - 1) / 2 };
    return Promise.all(
      targets.map(
        (el, i) =>
          el.animate(
            [
              { opacity: 0, transform: 'scale(0.4)' },
              { opacity: 1, transform: 'scale(1)' },
            ],
            {
              duration: 700,
              delay: gridDistance(i, cols, center) * 25,
              easing: EASE_OUT_BACK,
              fill: 'backwards',
            },
          ).finished,
      ),
    );
  }

  // A lone midpoint keyframe glows the sprite up from, and back down to, its own resting (or hovered) style.
  gridRipple(targets: HTMLElement[], cols: number, fromIndex: number): void {
    const origin = { x: fromIndex % cols, y: Math.floor(fromIndex / cols) };
    targets.forEach((el, i) => {
      const timing = {
        duration: 900,
        delay: gridDistance(i, cols, origin) * 35,
        easing: EASE_IN_OUT_SINE,
      };
      el.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.3)' },
          { transform: 'scale(1)' },
        ],
        timing,
      );
      el.firstElementChild?.animate(
        [{ offset: 0.5, opacity: 0.82, filter: 'grayscale(0) sepia(0.2)' }],
        timing,
      );
    });
  }

  // Forwards fill keeps the icon hidden until the caller removes or refills it.
  iconSwapOut(target: Element): Animation {
    return target.animate(
      [
        { opacity: 1, transform: 'scale(1) rotate(0deg)' },
        { opacity: 0, transform: 'scale(0.5) rotate(-20deg)' },
      ],
      { duration: 500, easing: EASE_IN_QUAD, fill: 'forwards' },
    );
  }

  iconSwapIn(target: Element): Animation {
    return target.animate(
      [
        { opacity: 0, transform: 'scale(0.5) rotate(20deg)' },
        { opacity: 1, transform: 'scale(1) rotate(0deg)' },
      ],
      { duration: 800, easing: EASE_OUT_BACK },
    );
  }

  // Loops forever, so the caller must cancel it on teardown.
  bob(target: Element): Animation {
    return target.animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }],
      {
        duration: 900,
        easing: EASE_IN_OUT_SINE,
        iterations: Infinity,
        direction: 'alternate',
      },
    );
  }

  protected isReduced(): boolean {
    return this.reducedMotion();
  }

  // Movement is dropped under reduced motion; fades and glows still play.
  protected motion<T extends object>(props: T): T | Record<string, never> {
    return this.isReduced() ? {} : props;
  }
}
