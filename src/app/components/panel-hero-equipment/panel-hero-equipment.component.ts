import { DecimalPipe } from '@angular/common';
import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { BadgeSkillPointsComponent } from '@components/badge-skill-points/badge-skill-points.component';
import { ButtonHeroCombatOrdersComponent } from '@components/button-hero-combat-orders/button-hero-combat-orders.component';
import { ButtonHeroTeachingsComponent } from '@components/button-hero-teachings/button-hero-teachings.component';
import { IconJobComponent } from '@components/icon-job/icon-job.component';
import { LabelJobComponent } from '@components/label-job/label-job.component';
import { ModalHeroBurstSkillsComponent } from '@components/modal-hero-burst-skills/modal-hero-burst-skills.component';
import { ModalHeroTeachingsComponent } from '@components/modal-hero-teachings/modal-hero-teachings.component';
import { PanelHeroEquipmentEquipmentComponent } from '@components/panel-hero-equipment-equipment/panel-hero-equipment-equipment.component';
import { PanelHeroEquipmentSkillsComponent } from '@components/panel-hero-equipment-skills/panel-hero-equipment-skills.component';
import { PanelHeroEquipmentStatsComponent } from '@components/panel-hero-equipment-stats/panel-hero-equipment-stats.component';
import { HideUntilLevelDirective } from '@directives/hide-until-level.directive';
import {
  FFBarProgressComponent,
  FFButtonComponent,
  FFIconComponent,
  FFSlotIconBlankComponent,
  FFSpotlightTargetDirective,
  FFTextNumberTweenComponent,
  TippyDirective,
} from '@felfhenor/ui';
import {
  HERO_COMBAT_ORDERS_REVEAL_LEVEL,
  HERO_REGALIA_REVEAL_LEVEL,
} from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import {
  heroBurstSkillsModalOpen,
  regaliaPageOpen,
  skillTreePageOpen,
} from '@helpers/engine/ui';
import { optimizeHeroesEquipment } from '@helpers/hero/character-equipment.ui';
import { characterBurstSkillOptions } from '@helpers/hero/job';
import { demoteHero, promoteHero } from '@helpers/hero/position-swapping';
import {
  characterCurrentRegalia,
  regaliaMatchesCharacter,
  regaliaMissingItems,
} from '@helpers/hero/regalia';
import { regaliaUpdate } from '@helpers/hero/regalia.ui';
import { isPlayerAtKingdom, worldPartyState } from '@helpers/index';
import { canModifyEquipment } from '@helpers/item/equipment';
import { armoryState, regaliasState } from '@helpers/state-game';
import { isAnyTrainerDiscovered } from '@helpers/trainer/trainer';
import type { Character, JobContent } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';
import { AnimationService } from '@services/animation.service';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';

@Component({
  selector: 'app-panel-hero-equipment',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    BadgeSkillPointsComponent,
    LabelJobComponent,
    PanelHeroEquipmentEquipmentComponent,
    PanelHeroEquipmentSkillsComponent,
    PanelHeroEquipmentStatsComponent,
    FFIconComponent,
    IconJobComponent,
    FFSlotIconBlankComponent,
    DecimalPipe,
    ButtonHeroCombatOrdersComponent,
    ButtonHeroTeachingsComponent,
    ModalHeroTeachingsComponent,
    ModalHeroBurstSkillsComponent,
    FFBarProgressComponent,
    FFTextNumberTweenComponent,
    HideUntilLevelDirective,
    FFButtonComponent,
    FFSpotlightTargetDirective,
    TippyDirective,
    SweetAlert2Module,
  ],
  templateUrl: './panel-hero-equipment.component.html',
  styleUrl: './panel-hero-equipment.component.scss',
})
export class PanelHeroEquipmentComponent {
  private anim = inject(AnimationService);

  public character = input.required<Character>();

  private regaliaUpdateSwal = viewChild<SwalComponent>('regaliaUpdateSwal');

  protected readonly combatOrdersRevealLevel = HERO_COMBAT_ORDERS_REVEAL_LEVEL;
  protected readonly regaliaRevealLevel = HERO_REGALIA_REVEAL_LEVEL;

  public isAtKingdomCurrently = computed(() => isPlayerAtKingdom());
  public teachingsUnlocked = computed(() => isAnyTrainerDiscovered());
  public canPromote = computed(
    () => worldPartyState().at(0)?.id !== this.character().id,
  );
  public canDemote = computed(
    () => worldPartyState().at(-1)?.id !== this.character().id,
  );

  public job = computed<JobContent | undefined>(() =>
    getEntry<JobContent>(this.character().jobId),
  );

  public equipmentModifiable = computed(() => canModifyEquipment());

  public hasBurstOptions = computed(
    () => characterBurstSkillOptions(this.character()).length > 0,
  );

  public currentRegalia = computed(() =>
    characterCurrentRegalia(regaliasState().entries, this.character()),
  );

  public regaliaMatches = computed(() => {
    const regalia = this.currentRegalia();
    return !!regalia && regaliaMatchesCharacter(regalia, this.character());
  });

  public regaliaMissingCount = computed(() => {
    const regalia = this.currentRegalia();
    return regalia
      ? regaliaMissingItems(regalia, this.character(), [
          ...regaliasState().vault,
          ...armoryState(),
        ]).length
      : 0;
  });

  promote() {
    promoteHero(this.character());
  }

  demote() {
    demoteHero(this.character());
  }

  optimize() {
    void optimizeHeroesEquipment([this.character()]);
  }

  public openBurstPicker(): void {
    heroBurstSkillsModalOpen(this.character().id);
  }

  public openRegalias(): void {
    regaliaPageOpen(this.character().id);
  }

  public openSkillTree(): void {
    skillTreePageOpen(this.character().id);
  }

  public requestRegaliaUpdate(skipConfirm = false): void {
    if (skipConfirm) {
      this.confirmRegaliaUpdate();
      return;
    }

    void this.regaliaUpdateSwal()?.fire();
  }

  public confirmRegaliaUpdate(): void {
    if (!this.regaliaMatches()) void regaliaUpdate(this.character().id);
  }

  public onEnter(event: AnimationCallbackEvent): void {
    this.anim.popIn(event.target);
  }

  public onLeave(event: AnimationCallbackEvent): void {
    this.anim
      .fadeOut(event.target)
      .then(() => event.animationComplete())
      .catch(() => event.animationComplete());
  }
}
