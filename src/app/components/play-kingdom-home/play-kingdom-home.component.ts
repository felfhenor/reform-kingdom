import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { TPipe } from '@pipes/t.pipe';
import { TPluralPipe } from '@pipes/t-plural.pipe';
import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { FFBarProgressComponent } from '@ff/components/bar-progress/bar-progress.component';
import { FFTextNumberTweenComponent } from '@ff/components/text-number-tween/text-number-tween.component';
import { FFButtonGlowDirective } from '@ff/motion/ff-button-glow.directive';
import { FFCardPageComponent } from '@ff/components/card-page/card-page.component';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { IconKingdomComponent } from '@components/icon-kingdom/icon-kingdom.component';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { isCaravanDiscovered } from '@helpers/caravan/caravan';
import { commissionCanFulfill } from '@helpers/commission/commission-fulfill';
import { getEntry } from '@helpers/content/content';
import { craftQueueTicksRemaining } from '@helpers/crafting/crafting';
import { recipeCraftTime } from '@helpers/crafting/recipe-craft-time';
import {
  craftQueueTotalTicks,
  craftQueueUnitsRemaining,
} from '@helpers/crafting/crafting.ui';
import {
  tradeskillBuilding,
  tradeskillsEnabled,
} from '@helpers/crafting/tradeskill';
import { ffModalOpen } from '@ff/modal/ff-modal-stack';
import { notifySuccess } from '@helpers/engine/notify';
import { formatDuration } from '@helpers/engine/timer';
import {
  kingdomSubviewForTradeskill,
  kingdomSubviewShow,
  uiClockTick,
} from '@helpers/engine/ui';
import { armoryCap, armoryGet } from '@helpers/kingdom/armory';
import { armoryFillColor } from '@helpers/kingdom/armory.ui';
import { unlockedAstralProjectorEntries } from '@helpers/kingdom/astral-projector.ui';
import { getBestiaryEntries } from '@helpers/kingdom/bestiary.ui';
import {
  isKingdomFeatureAvailable,
  KINGDOM_FEATURE_NAV,
} from '@helpers/kingdom/kingdom-nav.ui';
import {
  getMuseumCollectibleEntries,
  getMuseumRecipeEntries,
} from '@helpers/kingdom/museum.ui';
import {
  globalEffectSumsState,
  materialsState,
  workersState,
  worldHomeNodeNameState,
} from '@helpers/state-game';
import { raidDefenseRowViewModels } from '@helpers/town/raid/town-raid-defense.ui';
import { rumorsBought } from '@helpers/rumor/rumor.ui';
import { isFelDefeated } from '@helpers/lore/outro';
import {
  remembranceOverall,
  remembranceRows,
} from '@helpers/remembrance/remembrance.ui';
import { tasksClaimableIds } from '@helpers/task/task.ui';
import { homeNodeResetToDuchy } from '@helpers/town/town-spawn.ui';
import { workersLevelUpStatusEntries } from '@helpers/worker/worker-progression.ui';
import { isPlayerAtKingdom } from '@helpers/world';
import {
  worldNodeCaravan,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type { KingdomSubview, RecipeContent, Tradeskill } from '@interfaces';
import { clamp } from 'es-toolkit/compat';
import { FFCardSectionComponent } from '@ff/components/card-section/card-section.component';

@Component({
  selector: 'app-play-kingdom-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFCardSectionComponent,
    TPipe,
    TPluralPipe,
    FFAtlasImageComponent,
    FFButtonGlowDirective,
    FFCardPageComponent,
    DecimalPipe,
    IconKingdomComponent,
    FFSfxDirective,
    FFBarProgressComponent,
    FFTextNumberTweenComponent,
    FFButtonComponent,
  ],
  templateUrl: './play-kingdom-home.component.html',
})
export class PlayKingdomHomeComponent {
  protected readonly nav = KINGDOM_FEATURE_NAV;
  protected isFeatureAvailable = isKingdomFeatureAvailable;

  public isAtKingdomCurrently = computed(() => isPlayerAtKingdom());
  public canReclass = computed(() => !globalEffectSumsState().reclassDisabled);

  public materialCount = computed(() => Object.keys(materialsState()).length);

  public armoryCount = computed(() => armoryGet().length);
  public armoryCapValue = computed(() => armoryCap());
  public armoryColor = computed(() =>
    armoryFillColor(this.armoryCount(), this.armoryCapValue()),
  );

  public unlockedAstralSpellCount = computed(
    () => unlockedAstralProjectorEntries().length,
  );

  public museumCollectibleEntries = computed(() =>
    getMuseumCollectibleEntries(),
  );
  public museumCollectiblesFound = computed(
    () =>
      this.museumCollectibleEntries().filter((entry) => entry.discovered)
        .length,
  );

  public museumRecipeEntries = computed(() => getMuseumRecipeEntries());
  public museumRecipesFound = computed(
    () => this.museumRecipeEntries().filter((entry) => entry.discovered).length,
  );

  public bestiaryEntries = computed(() => getBestiaryEntries());
  public bestiaryDiscoveredCount = computed(
    () => this.bestiaryEntries().filter((entry) => entry.discovered).length,
  );

  public isRemembranceUnlocked = computed(() => isFelDefeated());
  public remembranceTotal = computed(() =>
    remembranceOverall(remembranceRows()),
  );

  public workerTotalCount = computed(() => Object.keys(workersState()).length);
  public workerBusyCount = computed(
    () =>
      Object.values(workersState()).filter(
        (worker) => worker.status.kind !== 'AtDuchy',
      ).length,
  );
  public workerLevelUpReadyCount = computed(
    () =>
      workersLevelUpStatusEntries().filter((entry) => entry.affordable).length,
  );

  public raidDefenseCount = computed(() => raidDefenseRowViewModels().length);

  public claimableTaskCount = computed(() => tasksClaimableIds().length);

  public boughtRumorCount = computed(() => rumorsBought().length);

  // Commissions ready to turn in right now - shown as a nudge on the tile.
  public fulfillableCommissionCount = computed(
    () =>
      worldNodesOfType('CaravanNode').filter((entry) => {
        const caravan = worldNodeCaravan(entry);
        return (
          !!caravan &&
          isCaravanDiscovered(caravan.id) &&
          commissionCanFulfill(caravan.id)
        );
      }).length,
  );

  public readonly tradeskillContent = computed(() => tradeskillsEnabled());

  // Also recomputes once a second so the progress bars never look frozen while the gameloop skips ticks (e.g. tab backgrounded).
  public tradeskillButtonViewModels = computed(() => {
    uiClockTick();

    return this.tradeskillContent().map((content) => {
      const tradeskill = content.name as Tradeskill;
      const building = tradeskillBuilding(tradeskill);
      const activeEntry = building.queue[0];
      const activeRecipe = activeEntry
        ? getEntry<RecipeContent>(activeEntry.recipeId)
        : undefined;

      const totalTicks = craftQueueTotalTicks(tradeskill);
      const remainingTicks = craftQueueTicksRemaining(tradeskill);
      const overallPercent =
        totalTicks > 0
          ? clamp(
              Math.round(((totalTicks - remainingTicks) / totalTicks) * 100),
              0,
              100,
            )
          : 0;
      const activePercent =
        activeEntry && activeRecipe
          ? clamp(
              Math.round(
                (activeEntry.ticksIntoCraft / recipeCraftTime(activeRecipe)) *
                  100,
              ),
              0,
              100,
            )
          : 0;

      return {
        subview: kingdomSubviewForTradeskill(tradeskill),
        label: contentName(content),
        sprite: content.sprite,
        tradeskill,
        level: building.level,
        xpCurrent: building.xp.current,
        xpMaximum: building.xp.maximum,
        xpPercent:
          building.xp.maximum > 0
            ? clamp(
                Math.round((building.xp.current / building.xp.maximum) * 100),
                0,
                100,
              )
            : 0,
        hasQueue: building.queue.length > 0,
        queueUnitsRemaining: craftQueueUnitsRemaining(tradeskill),
        overallPercent,
        activePercent,
        totalRemainingLabel:
          building.queue.length > 0
            ? formatDuration(remainingTicks)
            : undefined,
      };
    });
  });

  public isKingdomHome = computed(() => !worldHomeNodeNameState());

  public openSubview(subview: KingdomSubview): void {
    kingdomSubviewShow(subview);
  }

  public openReclassModal(): void {
    if (!this.isAtKingdomCurrently()) return;
    ffModalOpen('reclass-heroes');
  }

  public openRaidDefenseModal(): void {
    ffModalOpen('raid-defense');
  }

  public openTasksModal(): void {
    ffModalOpen('tasks');
  }

  public openRemembranceModal(): void {
    ffModalOpen('remembrance');
  }

  public openRumorsModal(): void {
    ffModalOpen('rumors');
  }

  public openImprovementsModal(): void {
    ffModalOpen('improvements');
  }

  public resetHome(): void {
    void homeNodeResetToDuchy();
    notifySuccess(t('playKingdomHome.theDuchyIsYour'));
  }
}
