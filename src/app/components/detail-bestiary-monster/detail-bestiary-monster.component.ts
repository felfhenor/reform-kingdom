import { DecimalPipe } from '@angular/common';
import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DetailMonsterSummaryComponent } from '@components/detail-monster-summary/detail-monster-summary.component';
import { RowBestiarySkillComponent } from '@components/row-bestiary-skill/row-bestiary-skill.component';
import { RowStatSummaryComponent } from '@components/row-stat-summary/row-stat-summary.component';
import { SlotCompletionRewardComponent } from '@components/slot-completion-reward/slot-completion-reward.component';
import {
  FFBlankSlateComponent,
  FFInputService,
  FFSelectDirective,
} from '@felfhenor/ui';
import { dropsForRun } from '@helpers/chaos/chaos-rows';
import { combatantFromMonster } from '@helpers/combat/combat-create';
import { t } from '@helpers/i18n/i18n';
import {
  bestiaryDropQuantityLabel,
  bestiaryEntryLevels,
  bestiaryMonsterSkills,
} from '@helpers/kingdom/bestiary.ui';
import {
  type BestiaryEntry,
  type Combatant,
  type EquipmentSkillContent,
  type MonsterId,
} from '@interfaces';
import { NgSelectComponent } from '@ng-select/ng-select';
import { ContentDescriptionPipe } from '@pipes/content-description.pipe';
import { TPipe } from '@pipes/t.pipe';
import { AnimationService } from '@services/animation.service';

type LevelOption = { value: number; label: string };

@Component({
  selector: 'app-detail-bestiary-monster',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFBlankSlateComponent,
    TPipe,
    ContentDescriptionPipe,
    FFSelectDirective,
    DecimalPipe,
    DetailMonsterSummaryComponent,
    RowBestiarySkillComponent,
    SlotCompletionRewardComponent,
    FormsModule,
    RowStatSummaryComponent,
    NgSelectComponent,
  ],
  templateUrl: './detail-bestiary-monster.component.html',
  styleUrl: './detail-bestiary-monster.component.scss',
})
export class DetailBestiaryMonsterComponent {
  private anim = inject(AnimationService);
  private readonly ffInput = inject(FFInputService);

  public entry = input.required<BestiaryEntry>();

  public selectedLevel = signal(1);

  private lastMonsterId?: MonsterId;

  protected isGamepadMode = computed(() => this.ffInput.mode() === 'gamepad');

  public levelOptions = computed<LevelOption[]>(() =>
    bestiaryEntryLevels(this.entry()).map((value) => ({
      value,
      label: t('detailBestiaryMonster.lv', { level: value }),
    })),
  );

  public skills = computed<EquipmentSkillContent[]>(() =>
    bestiaryMonsterSkills(this.entry().monster, this.selectedLevel()),
  );

  public combatantAtSelectedLevel = computed<Combatant>(() =>
    combatantFromMonster(this.entry().monster, this.selectedLevel(), 0),
  );

  public filteredDrops = computed(() =>
    dropsForRun(this.entry().monster.drops)
      .filter(
        (d) =>
          d.minLevel <= this.selectedLevel() &&
          d.maxLevel >= this.selectedLevel(),
      )
      .map((d) => ({
        ...d,
        label: bestiaryDropQuantityLabel(d, this.selectedLevel()),
      })),
  );

  constructor() {
    effect(() => {
      const entry = this.entry();
      if (entry.monster.id === this.lastMonsterId) return;

      this.lastMonsterId = entry.monster.id;
      this.selectedLevel.set(this.levelOptions()[0]?.value ?? 1);
    });
  }

  public onSkillEnter(event: AnimationCallbackEvent, index: number): void {
    this.anim.staggerIn(event.target, index);
  }
}
