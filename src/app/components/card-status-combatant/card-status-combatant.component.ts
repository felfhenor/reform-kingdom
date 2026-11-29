import { TPipe } from '@pipes/t.pipe';
import { DecimalPipe, NgTemplateOutlet, UpperCasePipe } from '@angular/common';
import type { ElementRef, AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { IconSpecComponent } from '@components/icon-spec/icon-spec.component';
import { FFAtlasAnimationComponent } from '@ff/components/atlas-animation/atlas-animation.component';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { FFBarProgressComponent } from '@ff/components/bar-progress/bar-progress.component';
import { IconSkillChargingComponent } from '@components/icon-skill-charging/icon-skill-charging.component';
import { IconStatusEffectComponent } from '@components/icon-statuseffect/icon-statuseffect.component';
import { FFTextNumberTweenComponent } from '@ff/components/text-number-tween/text-number-tween.component';
import { TooltipMonsterPreviewComponent } from '@components/tooltip-monster-preview/tooltip-monster-preview.component';
import { statusCardBarFillClass } from '@helpers/combat/combat-combatant-hp.ui';
import { damageNumberScale } from '@helpers/combat/combat-damage-events.ui';
import { heroLevelUpVfx$ } from '@helpers/engine/hero-level-up-vfx';
import type {
  DamageEventVariant,
  ElementVerdict,
  StatusCardEntry,
} from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { AnimationService } from '@services/animation.service';
import type { JSAnimation } from 'animejs';
import { CombatStatusPlaybackService } from '@services/combat-status-playback.service';

// Random X jitter so a burst of hits doesn't stream from one spot - smaller
// range when collapsed since the card itself is narrower.
const EXPANDED_X_JITTER_PERCENT = 36;
const COLLAPSED_X_JITTER_PERCENT = 18;

@Component({
  selector: 'app-card-status-combatant',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    DecimalPipe,
    IconSpecComponent,
    FFTextNumberTweenComponent,
    FFAtlasAnimationComponent,
    FFAtlasImageComponent,
    FFBarProgressComponent,
    IconStatusEffectComponent,
    IconSkillChargingComponent,
    UpperCasePipe,
    NgTemplateOutlet,
    TippyDirective,
    TooltipMonsterPreviewComponent,
  ],
  templateUrl: './card-status-combatant.component.html',
  styleUrl: './card-status-combatant.component.scss',
})
export class CardStatusCombatantComponent {
  private playback = inject(CombatStatusPlaybackService);
  private anim = inject(AnimationService);

  public entry = input.required<StatusCardEntry>();
  public expanded = input<boolean>(false);
  public effectsBelow = input<boolean>(false);
  // Reserving the line keeps cards from growing when a tag appears.
  public reserveElementTag = input<boolean>(false);
  public elementTag = input<ElementVerdict>();
  // Matches combatEventScopeRun's keyPrefix, so a simulated fight's events reach its own cards.
  public eventKeyPrefix = input<string>('');

  private card = viewChild<ElementRef<HTMLElement>>('card');

  private levelUpAnimation?: JSAnimation;

  protected readonly statusCardBarFillClass = statusCardBarFillClass;

  public damageNumbersByCombatant = this.playback.damageNumbersByCombatant;
  public skillCastByCombatant = this.playback.skillCastByCombatant;

  constructor() {
    const levelUpSubscription = heroLevelUpVfx$.subscribe((characterId) => {
      if (characterId !== this.entry().combatantId) return;

      const card = this.card()?.nativeElement;
      if (!card || this.levelUpAnimation?.completed === false) return;

      this.levelUpAnimation = this.anim.levelUp(card);
    });
    inject(DestroyRef).onDestroy(() => levelUpSubscription.unsubscribe());
  }

  public onDamageNumberEnter(
    event: AnimationCallbackEvent,
    amount: number,
    variant?: DamageEventVariant,
  ): void {
    const maxHp =
      this.entry().bars.find(
        (bar) => bar.variant === 'hp' || bar.variant === 'shield',
      )?.max ?? 0;

    this.anim.damageNumber(event.target, {
      lifetimeMs: this.playback.damageNumberLifetimeMs(variant),
      isHeal: amount > 0,
      variant,
      scale: damageNumberScale(amount, maxHp),
    });
  }

  public onStatusEffectEnter(event: AnimationCallbackEvent): void {
    this.anim.fadeIn(event.target, 200);
  }

  public onStatusEffectLeave(event: AnimationCallbackEvent): void {
    this.anim
      .fadeOut(event.target, 150)
      .then(() => event.animationComplete())
      .catch(() => event.animationComplete());
  }

  public xOffsetPercent(seed: number): number {
    const range = this.expanded()
      ? EXPANDED_X_JITTER_PERCENT
      : COLLAPSED_X_JITTER_PERCENT;
    return seed * range;
  }
}
