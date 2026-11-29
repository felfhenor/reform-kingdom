import { FFButtonComponent } from '@ff/components/button/button.component';
import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OptionsBaseComponent } from '@components/panel-options/option-base-page.component';
import { AnalyticsClickDirective } from '@directives/analytics-click.directive';
import {
  CHARACTER_MAX_LEVEL,
  TRADESKILL_MAX_LEVEL,
  WORKER_MAX_LEVEL,
} from '@helpers/config';
import { getEntriesByType } from '@helpers/content/content';
import { isRecipeDropGated } from '@helpers/crafting/recipe-drop-gated';
import {
  debugDiscoverAllRecipes,
  debugFillBestiary,
  debugGiveCollectible,
  debugGiveEquipment,
  debugGiveItem,
  debugMarkCaravanVisited,
  debugMarkTownVisited,
  debugRescueWorker,
  debugResetAllTutorials,
  debugResetBestiary,
  debugResetHeroTeachings,
  debugResetCommissions,
  debugSetCharacterLevel,
  debugSetGatherNodeLevel,
  debugSetTownReputation,
  debugSetTradeskillLevel,
  debugSetWorkerLevel,
  debugStartTownDefenseCombat,
  debugTelegraphRaid,
  debugUndiscoverRecipe,
  debugVisitWorldNode,
} from '@helpers/debug/debug.ui';
import {
  debugResetIntroCrawl,
  debugResetOutroCrawl,
  debugResetVictoryCard,
  debugShowDemoEnd,
} from '@helpers/debug/debug-story.ui';
import { debugResetAchievements } from '@helpers/debug/debug-achievements.ui';
import { debugResetTasks } from '@helpers/debug/debug-tasks.ui';
import { isDemoBuild } from '@helpers/demo/demo';
import { worldPartyState } from '@helpers/state-game';
import { TOWN_REPUTATION_THRESHOLDS } from '@helpers/town/reputation/town-reputation';
import { worldNodesOfType } from '@helpers/world-node/world-nodes';
import type {
  CaravanContent,
  CaravanId,
  CharacterId,
  CollectibleContent,
  CollectibleId,
  EquipmentContent,
  EquipmentId,
  ItemContent,
  ItemId,
  RecipeContent,
  RecipeId,
  TownContent,
  TownId,
  Tradeskill,
  WorkerContent,
  WorkerId,
} from '@interfaces';
import { ALL_TRADESKILLS } from '@interfaces';
import { NgSelectComponent } from '@ng-select/ng-select';
import { sortBy } from 'es-toolkit/compat';
import { FFCardSectionComponent } from '@ff/components/card-section/card-section.component';

@Component({
  selector: 'app-panel-options-debug',
  imports: [
    FFButtonComponent,
    FFCardSectionComponent,
    AnalyticsClickDirective,
    FormsModule,
    NgSelectComponent,
  ],
  templateUrl: './panel-options-debug.component.html',
  styleUrl: './panel-options-debug.component.scss',
})
export class PanelOptionsDebugComponent extends OptionsBaseComponent {
  public readonly isDemo = isDemoBuild();

  public selectedItemId = signal<ItemId | undefined>(undefined);
  public itemQuantity = signal<number>(1);

  public selectedEquipmentId = signal<EquipmentId | undefined>(undefined);
  public equipmentQuantity = signal<number>(1);

  public selectedCollectibleId = signal<CollectibleId | undefined>(undefined);
  public collectibleQuantity = signal<number>(1);

  public selectedRecipeId = signal<RecipeId | undefined>(undefined);

  public characterMaxLevel = CHARACTER_MAX_LEVEL;
  public selectedCharacterId = signal<CharacterId | undefined>(undefined);
  public characterLevel = signal<number>(1);

  public tradeskills = ALL_TRADESKILLS;
  public tradeskillMaxLevel = TRADESKILL_MAX_LEVEL;
  public selectedTradeskill = signal<Tradeskill | undefined>(undefined);
  public tradeskillLevel = signal<number>(1);

  public workerMaxLevel = WORKER_MAX_LEVEL;
  public selectedWorkerId = signal<WorkerId | undefined>(undefined);
  public workerLevel = signal<number>(1);
  public selectedGatherNodeName = signal<string | undefined>(undefined);
  public gatherNodeLevel = signal<number>(0);

  public townReputationMax = TOWN_REPUTATION_THRESHOLDS[4];
  public selectedTownId = signal<TownId | undefined>(undefined);
  public townReputationValue = signal<number>(0);
  public selectedCaravanId = signal<CaravanId | undefined>(undefined);

  public debugItems = computed(() =>
    sortBy(getEntriesByType<ItemContent>('item'), (item) => item.name).filter(
      (item) => !item.unobtainable,
    ),
  );

  public debugEquipment = computed(() =>
    sortBy(
      getEntriesByType<EquipmentContent>('equipment'),
      (item) => item.name,
    ),
  );

  public debugCollectibles = computed(() =>
    sortBy(
      getEntriesByType<CollectibleContent>('collectible'),
      (item) => item.name,
    ),
  );

  // Only drop-gated recipes have a discovery record to undo.
  public debugDropGatedRecipes = computed(() =>
    sortBy(
      getEntriesByType<RecipeContent>('recipe').filter((recipe) =>
        isRecipeDropGated(recipe.id),
      ),
      (recipe) => recipe.name,
    ),
  );

  public party = computed(() =>
    sortBy(worldPartyState(), (character) => character.name),
  );

  public debugWorkers = computed(() =>
    sortBy(getEntriesByType<WorkerContent>('worker'), (worker) => worker.name),
  );

  public debugGatherNodes = computed(() =>
    sortBy(
      worldNodesOfType('GatherNode').map((entry) => entry.nodeName),
      (nodeName) => nodeName,
    ),
  );

  public debugTowns = computed(() =>
    sortBy(getEntriesByType<TownContent>('town'), (town) => town.name),
  );

  public debugCaravans = computed(() =>
    sortBy(getEntriesByType<CaravanContent>('caravan'), (c) => c.name),
  );

  public giveItem(): void {
    const itemId = this.selectedItemId();
    if (!itemId) return;

    debugGiveItem(itemId, this.itemQuantity());
  }

  public giveEquipment(): void {
    const equipmentId = this.selectedEquipmentId();
    if (!equipmentId) return;

    debugGiveEquipment(equipmentId, this.equipmentQuantity());
  }

  public giveCollectible(): void {
    const collectibleId = this.selectedCollectibleId();
    if (!collectibleId) return;

    debugGiveCollectible(collectibleId, this.collectibleQuantity());
  }

  public setCharacterLevel(): void {
    const characterId = this.selectedCharacterId();
    if (!characterId) return;

    debugSetCharacterLevel(characterId, this.characterLevel());
  }

  public setTradeskillLevel(): void {
    const tradeskill = this.selectedTradeskill();
    if (!tradeskill) return;

    debugSetTradeskillLevel(tradeskill, this.tradeskillLevel());
  }

  public resetBestiary(): void {
    debugResetBestiary();
  }

  public resetHeroTeachings(): void {
    debugResetHeroTeachings();
  }

  public resetCommissions(): void {
    debugResetCommissions();
  }

  public resetTasks(): void {
    debugResetTasks();
  }

  public resetAchievements(): void {
    debugResetAchievements();
  }

  public resetIntroCrawl(): void {
    debugResetIntroCrawl();
  }

  public resetOutroCrawl(): void {
    debugResetOutroCrawl();
  }

  public resetVictoryCard(): void {
    debugResetVictoryCard();
  }

  public showDemoEnd(): void {
    debugShowDemoEnd();
  }

  public resetAllTutorials(): void {
    debugResetAllTutorials();
  }

  public fillBestiary(): void {
    debugFillBestiary();
  }

  public discoverAllRecipes(): void {
    debugDiscoverAllRecipes();
  }

  public undiscoverRecipe(): void {
    const recipeId = this.selectedRecipeId();
    if (!recipeId) return;

    debugUndiscoverRecipe(recipeId);
  }

  public rescueWorker(): void {
    const workerId = this.selectedWorkerId();
    if (!workerId) return;

    debugRescueWorker(workerId);
  }

  public setWorkerLevel(): void {
    const workerId = this.selectedWorkerId();
    if (!workerId) return;

    debugSetWorkerLevel(workerId, this.workerLevel());
  }

  public discoverGatherNode(): void {
    const nodeName = this.selectedGatherNodeName();
    if (!nodeName) return;

    debugVisitWorldNode(nodeName);
  }

  public setGatherNodeLevel(): void {
    const nodeName = this.selectedGatherNodeName();
    if (!nodeName) return;

    debugSetGatherNodeLevel(nodeName, this.gatherNodeLevel());
  }

  public setTownReputation(): void {
    const townId = this.selectedTownId();
    if (!townId) return;

    debugSetTownReputation(townId, this.townReputationValue());
  }

  public startTownDefenseCombat(): void {
    const townId = this.selectedTownId();
    if (!townId) return;

    debugStartTownDefenseCombat(townId);
  }

  public telegraphRaid(): void {
    const townId = this.selectedTownId();
    if (!townId) return;

    debugTelegraphRaid(townId);
  }

  public markTownVisited(): void {
    const townId = this.selectedTownId();
    if (!townId) return;

    debugMarkTownVisited(townId);
  }

  public markCaravanVisited(): void {
    const caravanId = this.selectedCaravanId();
    if (!caravanId) return;

    debugMarkCaravanVisited(caravanId);
  }
}
