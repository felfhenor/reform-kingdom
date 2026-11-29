import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { FFButtonGlowDirective } from '@ff/motion/ff-button-glow.directive';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { TooltipJobAbilityComponent } from '@components/tooltip-job-ability/tooltip-job-ability.component';
import { TooltipSkillPreviewComponent } from '@components/tooltip-skill-preview/tooltip-skill-preview.component';
import { FFSpotlightTargetDirective } from '@ff/spotlight/ff-spotlight-target.directive';
import { combatantFromCharacter } from '@helpers/combat/combat-create';
import { combatOrderBlockedFamilies } from '@helpers/combat/combat-order-evaluation.ui';
import { combatantSkills } from '@helpers/combat/combat-targetting';
import { getEntry } from '@helpers/content/content';
import { heroBurstSkillsModalOpen } from '@helpers/engine/ui';
import { characterJobAbilityRows } from '@helpers/hero/job-ability.ui';
import {
  characterBurstSkillOptions,
  characterChosenBurstSkills,
  characterNormalSkills,
} from '@helpers/hero/job';
import { equippedItemTypes } from '@helpers/item/equipment';
import type {
  Character,
  EquipmentItemType,
  EquipmentSkillContent,
  JobAbilityRow,
  JobContent,
} from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { skillEpCost } from '@helpers/hero/skill';

@Component({
  selector: 'app-panel-hero-equipment-skills',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    TPipe,
    ContentNamePipe,
    FFBlankSlateComponent,
    TippyDirective,
    SlotRarityOutlineComponent,
    TooltipSkillPreviewComponent,
    TooltipJobAbilityComponent,
    FFButtonGlowDirective,
    FFSlotIconBlankComponent,
    FFSpotlightTargetDirective,
    DecimalPipe,
    FFIconComponent,
  ],
  host: {
    class: 'flex flex-col min-h-0 pb-8',
  },
  templateUrl: './panel-hero-equipment-skills.component.html',
  styleUrl: './panel-hero-equipment-skills.component.scss',
})
export class PanelHeroEquipmentSkillsComponent {
  public character = input.required<Character>();

  // Includes skill tree discounts, which live in the skill's mods.
  public readonly epCost = skillEpCost;

  public job = computed<JobContent | undefined>(() =>
    getEntry<JobContent>(this.character().jobId),
  );

  public heroSkills = computed<EquipmentSkillContent[]>(() =>
    characterNormalSkills(this.character()),
  );

  public jobAbilities = computed<JobAbilityRow[]>(() =>
    characterJobAbilityRows(this.character()),
  );

  public hasBurstOptions = computed(
    () => characterBurstSkillOptions(this.character()).length > 0,
  );

  public chosenBurstSkill = computed<EquipmentSkillContent | undefined>(
    () => characterChosenBurstSkills(this.character())[0],
  );

  public heroCombatant = computed(() =>
    combatantFromCharacter(this.character()),
  );

  public blockedFamilies = computed(() => {
    const combatant = this.heroCombatant();
    return combatOrderBlockedFamilies(combatant, combatantSkills(combatant));
  });

  public equippedWeaponTypes = computed<EquipmentItemType[]>(() =>
    equippedItemTypes(this.character().equipment),
  );

  public weaponBlockedIds = computed(() =>
    (this.heroCombatant().weaponBlockedSkills ?? []).map((skill) => skill.id),
  );

  public openBurstPicker(): void {
    heroBurstSkillsModalOpen(this.character().id);
  }
}
