import { FFTabDirective } from '@ff/controls/ff-tab.directive';
import { FFTabsDirective } from '@ff/controls/ff-tabs.directive';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { contentName } from '@helpers/i18n/i18n-content';
import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import { FFTriggerTabsDirective } from '@ff/focus/ff-trigger-tabs.directive';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  viewChild,
} from '@angular/core';
import { FFPagePagedGridComponent } from '@ff/components/page-paged-grid/page-paged-grid.component';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { SlotMuseumCollectibleComponent } from '@components/slot-museum-collectible/slot-museum-collectible.component';
import { SlotMuseumEquipmentComponent } from '@components/slot-museum-equipment/slot-museum-equipment.component';
import { SlotMuseumItemComponent } from '@components/slot-museum-item/slot-museum-item.component';
import { SlotMuseumRecipeComponent } from '@components/slot-museum-recipe/slot-museum-recipe.component';
import { getEntry } from '@helpers/content/content';
import { recipeUnlockWithTokens } from '@helpers/crafting/recipes.ui';
import { notifyError, notifySuccess } from '@helpers/engine/notify';
import {
  filterMuseumCollectibleEntries,
  filterMuseumEquipmentEntries,
  filterMuseumItemEntries,
  filterMuseumRecipeEntries,
  getMuseumCollectibleEntries,
  getMuseumEquipmentEntries,
  getMuseumItemEntries,
  getMuseumRecipeEntries,
} from '@helpers/kingdom/museum.ui';
import { isFelDefeated } from '@helpers/lore';
import {
  type MuseumCollectibleEntry,
  type MuseumEquipmentEntry,
  type MuseumItemEntry,
  type MuseumRecipeEntry,
  type MuseumTab,
  type RecipeContent,
  type RecipeId,
} from '@interfaces';
import { FFBadgeCountComponent } from '@ff/components/badge-count/badge-count.component';

@Component({
  selector: 'app-play-kingdom-museum',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFTabsDirective,
    FFTabDirective,
    FFButtonComponent,
    FFBadgeCountComponent,
    ButtonKingdomBackComponent,
    TPipe,
    FFTriggerTabsDirective,
    SlotMuseumCollectibleComponent,
    SlotMuseumRecipeComponent,
    FFPagePagedGridComponent,
    NgTemplateOutlet,
    SlotMuseumItemComponent,
    SlotMuseumEquipmentComponent,
  ],
  templateUrl: './play-kingdom-museum.component.html',
  styleUrl: './play-kingdom-museum.component.scss',
})
export class PlayKingdomMuseumComponent {
  // Two grid instances (one per tab) rather than one bound to a union entry
  // type - each tab's slot component expects its own concrete entry shape,
  // and only one grid is ever in the DOM at a time via the tab `@if`/`@else`.
  private collectiblesGrid =
    viewChild<FFPagePagedGridComponent<MuseumCollectibleEntry>>(
      'collectiblesGrid',
    );
  private recipesGrid =
    viewChild<FFPagePagedGridComponent<MuseumRecipeEntry>>('recipesGrid');

  private itemsGrid =
    viewChild<FFPagePagedGridComponent<MuseumItemEntry>>('itemsGrid');

  private equipmentGrid =
    viewChild<FFPagePagedGridComponent<MuseumEquipmentEntry>>('equipmentGrid');

  public activeTab = signal<MuseumTab>('collectibles');

  public collectibleFilterFn = filterMuseumCollectibleEntries;
  public recipeFilterFn = filterMuseumRecipeEntries;
  public itemFilterFn = filterMuseumItemEntries;
  public equipmentFilterFn = filterMuseumEquipmentEntries;

  public collectibleEntries = computed(() => getMuseumCollectibleEntries());
  public recipeEntries = computed(() => getMuseumRecipeEntries());
  public itemEntries = computed(() => getMuseumItemEntries());
  public equipmentEntries = computed(() => getMuseumEquipmentEntries());

  public collectibleDiscoveredCount = computed(
    () => this.collectibleEntries().filter((entry) => entry.discovered).length,
  );
  public recipeDiscoveredCount = computed(
    () => this.recipeEntries().filter((entry) => entry.discovered).length,
  );
  public itemDiscoveredCount = computed(
    () => this.itemEntries().filter((entry) => entry.discovered).length,
  );
  public equipmentDiscoveredCount = computed(
    () => this.equipmentEntries().filter((entry) => entry.discovered).length,
  );

  public shouldShowSpoilerTabs = computed(() => isFelDefeated());

  public setTab(tab: MuseumTab): void {
    this.activeTab.set(tab);
    this.collectiblesGrid()?.resetPage();
    this.recipesGrid()?.resetPage();
    this.itemsGrid()?.resetPage();
    this.equipmentGrid()?.resetPage();
  }

  public async unlockRecipe(recipeId: RecipeId): Promise<void> {
    if (!(await recipeUnlockWithTokens(recipeId))) {
      notifyError(t('playKingdomMuseum.notEnoughTraderScrips'));
      return;
    }

    const recipe = getEntry<RecipeContent>(recipeId);
    if (!recipe) return;

    notifySuccess(
      t('playKingdomMuseum.recipeUnlocked', { name: contentName(recipe) }),
    );
  }
}
