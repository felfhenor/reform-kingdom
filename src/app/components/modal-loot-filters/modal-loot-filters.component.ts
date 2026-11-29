import { FFButtonComponent } from '@ff/components/button/button.component';
import { EnumLabelPipe } from '@pipes/enum-label.pipe';
import { TPipe } from '@pipes/t.pipe';
import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { DetailItemPreviewComponent } from '@components/detail-item-preview/detail-item-preview.component';
import { FFModalComponent } from '@ff/components/modal/modal.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { FFListReflowDirective } from '@ff/motion/ff-list-reflow.directive';
import { FFSelectDirective } from '@ff/controls/ff-select.directive';
import { FFStepperDirective } from '@ff/controls/ff-stepper.directive';
import { allEquipmentItemTypes } from '@helpers/item/equipment-types';
import { itemPreviewDisplay } from '@helpers/item/item-preview';
import {
  lootFilterAddException,
  lootFilterExceptionOptions,
  lootFilterExceptions,
  lootFilterRemoveException,
  lootFilterSetEquipmentTypeKept,
  lootFilterSetMinimumItemLevel,
  lootFilterSetRarityKept,
  lootFilterSetSourceSells,
  lootFilterSettings,
  lootFilterSummary,
} from '@helpers/kingdom/loot-filter.ui';
import { globalEffectSumsState } from '@helpers/state-game';
import type {
  DropRarity,
  EquipmentId,
  EquipmentItemType,
  LootFilterSettings,
  LootSource,
} from '@interfaces';
import {
  NgLabelTemplateDirective,
  NgOptionTemplateDirective,
  NgSelectComponent,
} from '@ng-select/ng-select';
import { TippyDirective } from '@ngneat/helipopper';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { AnimationService } from '@services/animation.service';
import { FFDisallowFocusDirective } from '@ff/focus/ff-disallow-focus.directive';

const RARITIES: DropRarity[] = [
  'Common',
  'Uncommon',
  'Rare',
  'Mystical',
  'Legendary',
];

@Component({
  selector: 'app-modal-loot-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    FFDisallowFocusDirective,
    EnumLabelPipe,
    TPipe,
    ContentNamePipe,
    FFStepperDirective,
    FFSelectDirective,
    FFModalComponent,
    FormsModule,
    NgSelectComponent,
    NgOptionTemplateDirective,
    NgLabelTemplateDirective,
    FFAtlasImageComponent,
    SlotRarityOutlineComponent,
    DetailItemPreviewComponent,
    TippyDirective,
    FFListReflowDirective,
  ],
  templateUrl: './modal-loot-filters.component.html',
})
export class ModalLootFiltersComponent {
  private anim = inject(AnimationService);

  public readonly rarities = RARITIES;
  public readonly equipmentTypes = allEquipmentItemTypes();

  public selectedExceptionId = signal<EquipmentId | undefined>(undefined);

  public readonly removeException = lootFilterRemoveException;

  public filters = computed<LootFilterSettings>(() => lootFilterSettings());
  public summary = computed(() => lootFilterSummary(this.filters()));

  public canCraft = computed(
    () => !globalEffectSumsState().tradeskillsDisabled,
  );
  public sources = computed<LootSource[]>(() => {
    if (!this.canCraft()) return ['Combat'];

    return ['Combat', 'Crafting'];
  });

  public exceptionOptions = computed(() =>
    lootFilterExceptionOptions(this.filters()),
  );
  public exceptions = computed(() =>
    lootFilterExceptions(this.filters()).map((content) => ({
      content,
      display: itemPreviewDisplay('equipment', content),
    })),
  );

  public toggleSource(source: LootSource): void {
    lootFilterSetSourceSells(source, !this.filters().sellFromSources[source]);
  }

  public toggleRarity(rarity: DropRarity): void {
    lootFilterSetRarityKept(rarity, !this.filters().keepRarities[rarity]);
  }

  public toggleType(type: EquipmentItemType): void {
    lootFilterSetEquipmentTypeKept(
      type,
      !this.filters().keepEquipmentTypes[type],
    );
  }

  public setMinimumItemLevel(value: number): void {
    if (Number.isNaN(value)) return;
    lootFilterSetMinimumItemLevel(value);
  }

  public addException(): void {
    const equipmentId = this.selectedExceptionId();
    if (!equipmentId) return;

    lootFilterAddException(equipmentId);
    this.selectedExceptionId.set(undefined);
  }

  public onEnter(event: AnimationCallbackEvent): void {
    this.anim.fadeIn(event.target, 200);
  }

  public onLeave(event: AnimationCallbackEvent): void {
    this.anim
      .fadeOut(event.target, 150)
      .then(() => event.animationComplete())
      .catch(() => event.animationComplete());
  }
}
