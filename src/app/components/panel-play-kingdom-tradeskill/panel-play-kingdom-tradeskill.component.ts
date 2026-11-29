import { contentName, contentNameById } from '@helpers/i18n/i18n-content';
import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { FFInputPromptComponent } from '@ff/components/input-prompt/input-prompt.component';
import { FFFocusRowDirective } from '@ff/focus/ff-focus-row.directive';
import { FFKeyboardDirective } from '@ff/controls/ff-keyboard.directive';
import { FFStepperDirective } from '@ff/controls/ff-stepper.directive';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { DecimalPipe, formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  LOCALE_ID,
  signal,
  viewChild,
} from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { FFBarProgressComponent } from '@ff/components/bar-progress/bar-progress.component';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { FFCardPageComponent } from '@ff/components/card-page/card-page.component';
import { IconItemPreviewComponent } from '@components/icon-item-preview/icon-item-preview.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { SlotRequirementComponent } from '@components/slot-requirement/slot-requirement.component';
import { FFTextNumberTweenComponent } from '@ff/components/text-number-tween/text-number-tween.component';
import { TooltipRecipePreviewComponent } from '@components/tooltip-recipe-preview/tooltip-recipe-preview.component';
import { FFListReflowDirective } from '@ff/motion/ff-list-reflow.directive';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { getEntry } from '@helpers/content/content';
import { getCraftableRecipeEntries } from '@helpers/crafting/crafting';
import {
  craftQueueStart,
  findStackableEntryIndex,
} from '@helpers/crafting/crafting-queue';
import { craftQueueRemove } from '@helpers/crafting/crafting-queue.ui';
import { recipeCraftTime } from '@helpers/crafting/recipe-craft-time';
import { filterCraftRecipeEntries } from '@helpers/crafting/recipe-filter.ui';
import {
  recipeResultContent,
  recipeResultSpritesheet,
} from '@helpers/crafting/recipes';
import {
  tradeskillActiveGate,
  tradeskillBuilding,
  tradeskillIdForName,
  tradeskillMaxQueueSize,
} from '@helpers/crafting/tradeskill';
import { formatDuration } from '@helpers/engine/timer';
import {
  craftingHideUncraftable,
  craftingHideUncraftableToggle,
  uiClockTick,
} from '@helpers/engine/ui';
import { workerCraftSlots } from '@helpers/worker/worker-crafting.ui';
import type {
  CollectibleContent,
  CraftQueueEntryId,
  CraftRecipeEntry,
  CraftRequirementEntry,
  RecipeContent,
  RecipeId,
  Tradeskill,
} from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { AnimationService } from '@services/animation.service';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';
import { chunk, clamp } from 'es-toolkit/compat';
import { FFAllowFocusDirective } from '@ff/focus/ff-allow-focus.directive';

@Component({
  selector: 'app-panel-play-kingdom-tradeskill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFAllowFocusDirective,
    TPipe,
    ContentNamePipe,
    FFInputPromptComponent,
    FFFocusRowDirective,
    FFKeyboardDirective,
    FFStepperDirective,
    FFButtonComponent,
    FFAtlasImageComponent,
    FFListReflowDirective,
    SlotRequirementComponent,
    FFBlankSlateComponent,
    FFBarProgressComponent,
    FFTextNumberTweenComponent,
    FFCardPageComponent,
    DecimalPipe,
    IconItemPreviewComponent,
    FFSlotIconBlankComponent,
    ButtonKingdomBackComponent,
    SweetAlert2Module,
    TippyDirective,
    TooltipRecipePreviewComponent,
    SlotRarityOutlineComponent,
    FFSfxDirective,
  ],
  templateUrl: './panel-play-kingdom-tradeskill.component.html',
})
export class PanelPlayKingdomTradeskillComponent {
  private locale = inject(LOCALE_ID);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private anim = inject(AnimationService);

  public tradeskill = input.required<Tradeskill>();

  private removeSwal = viewChild<SwalComponent>('removeSwal');

  public formatDuration = formatDuration;
  public recipeCraftTime = recipeCraftTime;

  public hideUncraftable = craftingHideUncraftable;
  public toggleHideUncraftable = craftingHideUncraftableToggle;

  public searchText = signal('');
  private pendingRemoveEntryId = signal<CraftQueueEntryId | undefined>(
    undefined,
  );
  private quantities = signal<Record<RecipeId, number>>({});

  public tradeskillName = computed(
    () => contentNameById(this.tradeskill()) ?? this.tradeskill(),
  );
  public building = computed(() => tradeskillBuilding(this.tradeskill()));

  // Four half-size worker squares share one full-size queue cell.
  public workerCraftGroups = computed(() => {
    const tradeskillId = tradeskillIdForName(this.tradeskill());
    return tradeskillId ? chunk(workerCraftSlots(tradeskillId), 4) : [];
  });
  public recipeEntries = computed(() =>
    getCraftableRecipeEntries(this.tradeskill()),
  );

  public uncraftableCount = computed(
    () =>
      this.recipeEntries().filter((entry) => entry.maxCraftable === 0).length,
  );

  public visibleRecipeEntries = computed(() =>
    filterCraftRecipeEntries(
      this.hideUncraftable()
        ? this.recipeEntries().filter((entry) => entry.maxCraftable > 0)
        : this.recipeEntries(),
      this.searchText(),
    ),
  );
  public queueSize = computed(() =>
    Array(
      tradeskillMaxQueueSize(this.building().level, this.tradeskill()),
    ).fill(null),
  );

  public gateCollectible = computed(() => {
    const gate = tradeskillActiveGate(this.tradeskill());
    return gate
      ? getEntry<CollectibleContent>(gate.requiredCollectibleId)
      : undefined;
  });

  public gateNextLevel = computed(() => this.building().level + 1);

  // Also recomputes once a second so the remaining-time text never looks frozen while the gameloop skips ticks (e.g. tab backgrounded).
  public queueViewModels = computed(() => {
    uiClockTick();

    return this.building().queue.map((entry) => {
      const recipe = getEntry<RecipeContent>(entry.recipeId);

      return {
        entry,
        resultContent: recipe ? recipeResultContent(recipe) : undefined,
        resultSpritesheet: recipe
          ? recipeResultSpritesheet(recipe)
          : ('item' as const),
        remaining: recipe
          ? formatDuration(recipeCraftTime(recipe) - entry.ticksIntoCraft)
          : '',
      };
    });
  });

  public onSearchInput(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }

  public isQueueFullForRecipe(recipeId: RecipeId): boolean {
    const building = this.building();
    const maxSize = tradeskillMaxQueueSize(building.level, this.tradeskill());
    if (building.queue.length < maxSize) return false;

    return findStackableEntryIndex(building.queue, recipeId) === -1;
  }

  public quantityFor(recipeId: RecipeId): number {
    return this.quantities()[recipeId] ?? 1;
  }

  public displayQuantity(recipeId: RecipeId, maxQueueable: number): number {
    return clamp(Math.floor(this.quantityFor(recipeId)), 1, maxQueueable);
  }

  // Steps from the clamped displayed value (not the raw stored one), and
  // writes back through the signal - native `stepUp`/`stepDown` on the input
  // itself don't fire an `input` event, so driving the buttons that way left
  // the stored quantity out of sync with what was visibly shown.
  public stepQuantity(
    recipeId: RecipeId,
    maxQueueable: number,
    delta: number,
  ): void {
    const next = clamp(
      this.displayQuantity(recipeId, maxQueueable) + delta,
      1,
      maxQueueable,
    );

    this.quantities.update((quantities) => ({
      ...quantities,
      [recipeId]: next,
    }));
  }

  // Clamps live as the user types so the field never shows more than one batch can queue.
  public onQuantityInput(
    input: HTMLInputElement,
    event: Event,
    recipeId: RecipeId,
    maxQueueable: number,
  ): void {
    const value = (event.target as HTMLInputElement).valueAsNumber;
    const clamped = Number.isFinite(value) ? clamp(value, 1, maxQueueable) : 1;

    this.quantities.update((quantities) => ({
      ...quantities,
      [recipeId]: clamped,
    }));

    input.value = clamped.toString();
  }

  public requirementTooltip(entry: CraftRequirementEntry): string {
    const name = entry.content ? contentName(entry.content) : '???';

    if (entry.kind === 'collectible')
      return t('panelPlayKingdomTradeskill.notConsumed', { name });

    const owned = formatNumber(entry.owned, this.locale);
    const quantity = formatNumber(entry.quantity, this.locale);
    return `${name} (${owned}/${quantity})`;
  }

  public xpChanceTooltip(entry: CraftRecipeEntry): string {
    return t('panelPlayKingdomTradeskill.chanceToGainTradeskill', {
      xpChanceTier: entry.xpChanceTier,
      xpChance: Math.round(entry.xpChance),
    });
  }

  public levelLockedTooltip(entry: CraftRecipeEntry): string {
    return t('panelPlayKingdomTradeskill.youCanTCraft', {
      tradeskill: this.tradeskillName(),
      minTradeskillLevel: entry.recipe.minTradeskillLevel,
    });
  }

  public craft(
    recipeId: RecipeId,
    maxQueueable: number,
    sourceEl: HTMLElement,
  ): void {
    const quantity = this.displayQuantity(recipeId, maxQueueable);
    const slotIndex = this.queueSlotIndexFor(recipeId);
    if (!craftQueueStart(this.tradeskill(), recipeId, quantity)) return;

    const targetEl = this.host.nativeElement.querySelector(
      `[data-queue-slot="${slotIndex}"]`,
    );
    if (targetEl) this.anim.flyTo(sourceEl, targetEl, 'pulse');
  }

  // Mirrors where the queue will put the craft: onto an existing stack, else the first free slot.
  private queueSlotIndexFor(recipeId: RecipeId): number {
    const { queue } = this.building();
    const stackIndex = findStackableEntryIndex(queue, recipeId);
    return stackIndex === -1 ? queue.length : stackIndex;
  }

  public requestRemoveQueueEntry(
    event: Event,
    entryId: CraftQueueEntryId,
    skipConfirm = false,
  ): void {
    event.preventDefault();
    this.pendingRemoveEntryId.set(entryId);
    if (skipConfirm) {
      this.confirmRemoveQueueEntry();
      return;
    }

    this.removeSwal()?.fire();
  }

  public confirmRemoveQueueEntry(): void {
    const entryId = this.pendingRemoveEntryId();
    if (!entryId) return;

    craftQueueRemove(this.tradeskill(), entryId);
    this.pendingRemoveEntryId.set(undefined);
  }
}
