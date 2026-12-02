import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { CardStatusCombatantComponent } from '@components/card-status-combatant/card-status-combatant.component';
import { combatantHealthBar } from '@helpers/combat/combat-combatant-hp.ui';
import { combatantDisplayName } from '@helpers/combat/combat-create';
import { combatantChargingSkillPreviews } from '@helpers/combat/combat-skill-delay.ui';
import { combatantStatusEffectPreviews } from '@helpers/combat/combat-statuseffects.ui';
import { getEntry } from '@helpers/content/content';
import type { Combatant, MonsterContent, StatusCardEntry } from '@interfaces';
import { AnimationService } from '@services/animation.service';
import { chunk } from 'es-toolkit/compat';

// Max cards per row - extras wrap onto a new row above.
const COMBATANTS_PER_ROW = 4;

@Component({
  selector: 'app-status-encounter-combatants',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardStatusCombatantComponent],
  templateUrl: './status-encounter-combatants.component.html',
  styleUrl: './status-encounter-combatants.component.scss',
})
export class StatusEncounterCombatantsComponent {
  private anim = inject(AnimationService);

  public combatants = input.required<Combatant[]>();
  public expanded = input<boolean>(false);
  public slideIn = input<boolean>(false);

  public entries = computed<StatusCardEntry[]>(() =>
    this.combatants().map((combatant) => ({
      combatantId: combatant.id,
      name: combatantDisplayName(combatant),
      monster: combatant.monsterId
        ? getEntry<MonsterContent>(combatant.monsterId)
        : undefined,
      level: combatant.level,
      combatant,
      spritesheet: 'monster',
      spriteAssetName: combatant.sprite ?? '',
      spriteFrames: combatant.frames,
      isDead: combatant.hp <= 0,
      bars: [
        combatantHealthBar(
          combatant.hp,
          Math.max(combatant.totalStats.Health, 1),
          combatant.shield,
        ),
      ],
      statusEffects: combatantStatusEffectPreviews(combatant),
      chargingSkills: combatantChargingSkillPreviews(combatant),
    })),
  );

  // The template stacks rows in `column-reverse` so row 0 sits nearest the hero row, wrapping upward.
  public rows = computed(() => chunk(this.entries(), COMBATANTS_PER_ROW));

  // Transform is dropped afterwards so it doesn't leave a stacking context that hides neighbours' damage numbers.
  public onEnter(event: AnimationCallbackEvent): void {
    if (!this.slideIn()) return;

    void this.anim
      .slideIn(event.target)
      .then(() =>
        (event.target as HTMLElement).style.removeProperty('transform'),
      );
  }
}
