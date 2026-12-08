import { Injectable } from '@angular/core';
import { FFMotionService } from '@felfhenor/ui';
import type { DamageEventVariant, DropRarity } from '@interfaces';
import { animate, createTimer, type JSAnimation } from 'animejs';
import { sumBy } from 'es-toolkit/compat';

// hold: fraction of the lifetime spent fully opaque; rise: px travelled; tilt: total random rotation range in degrees.
const DAMAGE_NUMBER_PROFILES: Record<
  'normal' | 'heal' | DamageEventVariant,
  { hold: number; rise: number; tilt: number }
> = {
  normal: { hold: 0.45, rise: 24, tilt: 24 },
  heal: { hold: 0.45, rise: 30, tilt: 0 },
  critical: { hold: 0.6, rise: 29, tilt: 8 },
  miss: { hold: 0.3, rise: 8, tilt: 0 },
  block: { hold: 0.4, rise: 12, tilt: 0 },
  energy: { hold: 0.45, rise: 30, tilt: 0 },
  xp: { hold: 0.5, rise: 26, tilt: 0 },
  shield: { hold: 0.4, rise: 16, tilt: 0 },
};

const SHATTER_COLUMNS = 7;
const SHATTER_ROWS = 4;
// Outer vertices are pushed out this far so each shard keeps its slice of a shadow-xl.
const SHATTER_EDGE_BLEED_PX = 48;
const SHATTER_SHARD_MS = 650;
const SHATTER_SMOKE_MS = 750;

// burst: particles on arrival; reach: px past the slot edge; twinkleMs: idle spawn interval; glowPx: 0 for none.
const REWARD_SPARKLE_TIERS: Record<
  DropRarity,
  { burst: number; reach: number; twinkleMs: number; glowPx: number }
> = {
  Common: { burst: 8, reach: 16, twinkleMs: 1100, glowPx: 0 },
  Uncommon: { burst: 12, reach: 22, twinkleMs: 800, glowPx: 6 },
  Rare: { burst: 18, reach: 30, twinkleMs: 550, glowPx: 10 },
  Mystical: { burst: 26, reach: 38, twinkleMs: 380, glowPx: 14 },
  Legendary: { burst: 36, reach: 48, twinkleMs: 240, glowPx: 18 },
};
const REWARD_SPARKLE_STAR =
  'polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%)';

@Injectable({
  providedIn: 'root',
})
export class AnimationService extends FFMotionService {
  // Angular can fire a leave handler twice for one element; a second shatter would clone the shards too.
  private shattering = new WeakMap<Element, Promise<unknown>>();

  // Duration is capped at `lifetimeMs` since the playback service removes the element on its own timer.
  damageNumber(
    target: Element,
    options: {
      lifetimeMs: number;
      isHeal: boolean;
      variant?: DamageEventVariant;
      scale: number;
    },
  ): JSAnimation {
    const { lifetimeMs, isHeal, variant, scale } = options;
    const el = target as HTMLElement;
    el.style.opacity = '0';

    const profile =
      DAMAGE_NUMBER_PROFILES[variant ?? (isHeal ? 'heal' : 'normal')];
    const duration = lifetimeMs * (0.8 + Math.random() * 0.2);
    const holdMs = duration * profile.hold;
    const startY = (Math.random() - 0.5) * 12;
    const rise = profile.rise * (0.75 + Math.random() * 0.5);
    const tilt = (Math.random() - 0.5) * profile.tilt;

    return animate(el, {
      opacity: [
        { from: 0, to: 1, duration: 80, ease: 'outQuad' },
        { to: 1, duration: holdMs },
        { to: 0, duration: duration - 80 - holdMs, ease: 'inQuad' },
      ],
      ...this.motion({
        scale: this.damageNumberScaleKeyframes(scale, isHeal, variant),
        translateY: [
          { from: startY, to: startY - rise, duration, ease: 'outQuad' },
        ],
        translateX: this.damageNumberShiftKeyframes(duration, variant),
        rotate: [{ from: tilt, to: tilt * 0.3, duration, ease: 'outQuad' }],
        ...(variant === 'critical' ? { color: this.critFlashKeyframes() } : {}),
      }),
    });
  }

  private damageNumberScaleKeyframes(
    scale: number,
    isHeal: boolean,
    variant?: DamageEventVariant,
  ) {
    if (variant === 'critical') {
      return [
        { from: 0.3, to: scale * 1.7, duration: 110, ease: 'outQuad' },
        { to: scale * 1.3, duration: 140, ease: 'inOutQuad' },
      ];
    }

    if (variant === 'miss') {
      return [{ from: 0.6, to: 0.95, duration: 120, ease: 'outQuad' }];
    }

    if (variant === 'block') {
      return [
        { from: 0.5, to: 1.2, duration: 90, ease: 'outQuad' },
        { to: 1, duration: 120, ease: 'outBack' },
      ];
    }

    if (isHeal) {
      return [{ from: 0.8, to: scale, duration: 160, ease: 'outQuad' }];
    }

    return [
      { from: 0.4, to: scale * 1.25, duration: 110, ease: 'outQuad' },
      { to: scale, duration: 110, ease: 'inOutQuad' },
    ];
  }

  // Crits shake before drifting, and a miss slides sideways like the target stepped aside.
  private damageNumberShiftKeyframes(
    duration: number,
    variant?: DamageEventVariant,
  ) {
    const drift = (Math.random() - 0.5) * 20;

    if (variant === 'critical') {
      return [
        { from: 0, to: -4, duration: 40 },
        { to: 4, duration: 60 },
        { to: -3, duration: 60 },
        { to: 3, duration: 60 },
        { to: drift, duration: duration - 220, ease: 'inOutSine' },
      ];
    }

    if (variant === 'miss') {
      const direction = Math.random() < 0.5 ? -1 : 1;
      return [{ from: 0, to: direction * 22, duration, ease: 'outQuad' }];
    }

    return [{ from: 0, to: drift, duration, ease: 'inOutSine' }];
  }

  private critFlashKeyframes() {
    return [
      { from: '#fbbf24', to: '#ffffff', duration: 70 },
      { to: '#fbbf24', duration: 70 },
      { to: '#ffffff', duration: 70 },
      { to: '#fbbf24', duration: 70 },
      { to: '#ffffff', duration: 70 },
      { to: '#fbbf24', duration: 70 },
    ];
  }

  levelUp(target: Element): JSAnimation {
    if (this.isReduced()) return this.goldGlow(target);

    this.pulse(target);
    return this.goldGlow(target);
  }

  // Hides `target` and scatters clipped clones of it as shards that dissolve into smoke; meant for a leave handler,
  // since the shards live inside `target` and go away with it.
  shatterIntoSmoke(target: Element): Promise<unknown> {
    if (this.isReduced()) return this.fadeOut(target).then(() => undefined);

    const running = this.shattering.get(target);
    if (running) return running;

    const el = target as HTMLElement;
    // A CSS animation ending mid-shatter would make Angular treat the leave as finished.
    el.style.animation = 'none';
    // Shards and smoke fly past the box, so an overflow-clipped card (page-card) would trap them inside it.
    el.style.overflow = 'visible';
    const source = el.cloneNode(true) as HTMLElement;
    const points = this.shatterGrid(el.offsetWidth, el.offsetHeight);
    el.style.visibility = 'hidden';

    const animations = points.slice(1).flatMap((row, r) =>
      row.slice(1).flatMap((_, c) => {
        const polygon = [
          points[r][c],
          points[r][c + 1],
          points[r + 1][c + 1],
          points[r + 1][c],
        ];
        const delay = Math.random() * 150;
        return [
          this.shatterShard(el, source, polygon, delay),
          this.smokePuff(el, polygon, delay),
        ];
      }),
    );
    const done = Promise.all(animations);
    this.shattering.set(target, done);
    return done;
  }

  // Jittered interior vertices make irregular shards that still tile the box with no gaps.
  private shatterGrid(width: number, height: number): [number, number][][] {
    const cellWidth = width / SHATTER_COLUMNS;
    const cellHeight = height / SHATTER_ROWS;
    const place = (index: number, count: number, cell: number) => {
      if (index === 0) return -SHATTER_EDGE_BLEED_PX;
      if (index === count) return count * cell + SHATTER_EDGE_BLEED_PX;
      return (index + (Math.random() - 0.5) * 0.6) * cell;
    };

    return Array.from({ length: SHATTER_ROWS + 1 }, (_, r) =>
      Array.from({ length: SHATTER_COLUMNS + 1 }, (_, c) => [
        place(c, SHATTER_COLUMNS, cellWidth),
        place(r, SHATTER_ROWS, cellHeight),
      ]),
    );
  }

  private polygonCenter(polygon: [number, number][]): [number, number] {
    return [
      sumBy(polygon, ([x]) => x) / polygon.length,
      sumBy(polygon, ([, y]) => y) / polygon.length,
    ];
  }

  private shatterShard(
    host: HTMLElement,
    source: HTMLElement,
    polygon: [number, number][],
    delay: number,
  ): JSAnimation {
    const [cx, cy] = this.polygonCenter(polygon);
    const shard = source.cloneNode(true) as HTMLElement;
    Object.assign(shard.style, {
      position: 'absolute',
      inset: '0',
      margin: '0',
      visibility: 'visible',
      animation: 'none',
      transition: 'none',
      transformOrigin: `${cx}px ${cy}px`,
      clipPath: `polygon(${polygon.map(([x, y]) => `${x}px ${y}px`).join(',')})`,
    });
    host.appendChild(shard);

    const dx = cx - host.offsetWidth / 2;
    const dy = cy - host.offsetHeight / 2;
    return animate(shard, {
      translateX: dx * 0.4 + (Math.random() - 0.5) * 40,
      translateY: dy * 0.4 - 10 - Math.random() * 30,
      rotate: (Math.random() - 0.5) * 50,
      scale: 0.6,
      opacity: { to: 0, ease: 'inQuad' },
      duration: SHATTER_SHARD_MS,
      delay,
      ease: 'outCubic',
    });
  }

  private smokePuff(
    host: HTMLElement,
    polygon: [number, number][],
    delay: number,
  ): JSAnimation {
    const [cx, cy] = this.polygonCenter(polygon);
    const size = (host.offsetWidth / SHATTER_COLUMNS) * 1.6;
    const puff = document.createElement('div');
    Object.assign(puff.style, {
      position: 'absolute',
      left: `${cx - size / 2}px`,
      top: `${cy - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: '9999px',
      visibility: 'visible',
      opacity: '0',
      background:
        'radial-gradient(circle, color-mix(in oklab, var(--color-base-content) 40%, transparent) 0%, transparent 70%)',
    });
    host.appendChild(puff);

    return animate(puff, {
      translateX: (Math.random() - 0.5) * 50,
      translateY: -20 - Math.random() * 40,
      scale: [0.3, 1.8],
      opacity: [
        { to: 1, duration: SHATTER_SMOKE_MS * 0.25, ease: 'outQuad' },
        { to: 0, duration: SHATTER_SMOKE_MS * 0.75, ease: 'inQuad' },
      ],
      delay: delay + 60,
      ease: 'outQuad',
    });
  }
  // Bursts glitter in the rarity color out of `slot`, then keeps it twinkling and glowing until the returned stop is called.
  rewardSparkle(slot: HTMLElement, rarity: DropRarity): () => void {
    const tier = REWARD_SPARKLE_TIERS[rarity];
    const color = `var(--color-${rarity.toLowerCase()})`;
    const layer = this.rewardLayer(slot);
    const stopGlow =
      tier.glowPx > 0
        ? this.rewardGlow(layer, slot, color, tier.glowPx)
        : () => undefined;
    if (this.isReduced()) return stopGlow;

    animate(slot, { scale: [1.25, 1], duration: 500, ease: 'outBack' });
    const rect = this.visibleRect(slot);
    if (rect) this.sparkleBurst(layer, rect, rarity);
    const twinkle = createTimer({
      duration: tier.twinkleMs,
      loop: true,
      onLoop: () => {
        const now = this.visibleRect(slot);
        if (now) this.sparkleParticle(layer, now, color, tier.reach * 0.4, 0);
      },
    });
    return () => {
      stopGlow();
      twinkle.cancel();
    };
  }

  // Snapshots the slot now, so the burst still plays after a trade removes it; a closing dialog would hide its particles.
  captureRewardBurst(
    slot: HTMLElement,
    rarity: DropRarity,
  ): (dialogClosing: boolean) => void {
    const layer = this.rewardLayer(slot);
    const rect = this.visibleRect(slot);
    return (dialogClosing) => {
      if (!rect || this.isReduced()) return;
      this.sparkleBurst(dialogClosing ? document.body : layer, rect, rarity);
    };
  }

  private sparkleBurst(
    layer: Element,
    rect: DOMRect,
    rarity: DropRarity,
  ): void {
    const { burst, reach } = REWARD_SPARKLE_TIERS[rarity];
    const color = `var(--color-${rarity.toLowerCase()})`;
    for (let i = 0; i < burst; i++) {
      this.sparkleParticle(layer, rect, color, reach, Math.random() * 180);
    }
  }

  // Follows the slot every frame, so it stays put while the modal body scrolls.
  private rewardGlow(
    layer: Element,
    slot: HTMLElement,
    color: string,
    px: number,
  ): () => void {
    const el = document.createElement('div');
    Object.assign(el.style, {
      position: 'fixed',
      pointerEvents: 'none',
      zIndex: '999',
    });
    layer.appendChild(el);
    this.rewardGlowFollow(el, slot);
    const pulse = animate(el, {
      boxShadow: [
        `0 0 ${px * 2}px ${px / 2}px ${color}`,
        `0 0 ${px * 0.6}px ${px / 6}px ${color}`,
      ],
      duration: 1100,
      alternate: true,
      loop: true,
      ease: 'inOutSine',
      onUpdate: () => this.rewardGlowFollow(el, slot),
    });
    return () => {
      pulse.cancel();
      el.remove();
    };
  }

  private rewardGlowFollow(el: HTMLElement, slot: HTMLElement): void {
    const rect = slot.getBoundingClientRect();
    Object.assign(el.style, {
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      visibility:
        rect.width > 0 && this.isInScrollView(slot, rect)
          ? 'visible'
          : 'hidden',
    });
  }

  // Particles sit outside the modal's scroll box, so a scrolled-away slot would sparkle over the title or backdrop.
  private isInScrollView(slot: HTMLElement, rect: DOMRect): boolean {
    const box = slot.closest('.overflow-y-auto')?.getBoundingClientRect();
    return !box || (rect.bottom > box.top && rect.top < box.bottom);
  }

  // Effects sit in the dialog's top layer, since the modal body clips anything past its scroll box.
  private rewardLayer(slot: HTMLElement): Element {
    return slot.closest('dialog') ?? document.body;
  }

  private visibleRect(slot: HTMLElement): DOMRect | undefined {
    const rect = slot.getBoundingClientRect();
    return rect.width > 0 && this.isInScrollView(slot, rect) ? rect : undefined;
  }

  // One star that flies out from inside the slot and winks out; a white one now and then reads as glitter.
  private sparkleParticle(
    layer: Element,
    rect: DOMRect,
    color: string,
    reach: number,
    delay: number,
  ): void {
    const size = 5 + Math.random() * 6;
    const angle = Math.random() * Math.PI * 2;
    const start = Math.random() * 0.6 * (rect.width / 2);
    const end = rect.width / 2 + Math.random() * reach;
    const el = document.createElement('div');
    Object.assign(el.style, {
      position: 'fixed',
      left: `${rect.left + rect.width / 2 - size / 2}px`,
      top: `${rect.top + rect.height / 2 - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      pointerEvents: 'none',
      zIndex: '1000',
      clipPath: REWARD_SPARKLE_STAR,
      background: Math.random() < 0.25 ? 'var(--color-common)' : color,
    });
    layer.appendChild(el);

    const duration = 650 + Math.random() * 450;
    animate(el, {
      translateX: [Math.cos(angle) * start, Math.cos(angle) * end],
      translateY: [Math.sin(angle) * start, Math.sin(angle) * end + 6],
      scale: [
        { from: 0, to: 1.2, duration: duration * 0.25, ease: 'outQuad' },
        { to: 0, duration: duration * 0.75, ease: 'inQuad' },
      ],
      rotate: (Math.random() - 0.5) * 360,
      duration,
      delay,
      ease: 'outExpo',
      onComplete: () => el.remove(),
    });
  }
}
