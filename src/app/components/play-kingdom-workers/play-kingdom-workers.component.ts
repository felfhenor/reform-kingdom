import { contentName, nodeNameText } from '@helpers/i18n/i18n-content';
import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import { ContentDescriptionPipe } from '@pipes/content-description.pipe';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { FFFocusOnChangeDirective } from '@ff/focus/ff-focus-on-change.directive';
import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { FFAtlasAnimationComponent } from '@ff/components/atlas-animation/atlas-animation.component';
import { FFBarProgressComponent } from '@ff/components/bar-progress/bar-progress.component';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { FFCardPageComponent } from '@ff/components/card-page/card-page.component';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { PanelKingdomWorkersAssignmentCraftComponent } from '@components/panel-kingdom-workers-assignment-craft/panel-kingdom-workers-assignment-craft.component';
import { PanelKingdomWorkersAssignmentNodeComponent } from '@components/panel-kingdom-workers-assignment-node/panel-kingdom-workers-assignment-node.component';
import { RowCurrencyCostComponent } from '@components/row-currency-cost/row-currency-cost.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import { SpriteNodeComponent } from '@components/sprite-node/sprite-node.component';
import { FFTextNumberTweenComponent } from '@ff/components/text-number-tween/text-number-tween.component';
import { FFListRowDirective } from '@ff/controls/ff-list-row.directive';
import { FFSfxDirective } from '@ff/controls/ff-sfx.directive';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { FFSpotlightTargetDirective } from '@ff/spotlight/ff-spotlight-target.directive';
import { getEntry } from '@helpers/content/content';
import { formatDuration } from '@helpers/engine/timer';
import { workersSelectedWorkerId } from '@helpers/engine/ui';
import { travelTicksRemaining } from '@helpers/hero/travel-progress';
import { goldCoinId } from '@helpers/item/materials';
import { discoveredWorkersState, workersState } from '@helpers/state-game';
import { isWorkerCombatNode } from '@helpers/worker/worker-combat';
import { workerCraftRemainingTicks } from '@helpers/worker/worker-crafting.ui';
import {
  kingdomWorkerStatsForLevel,
  workerIsReadyToLevelUp,
  workerLevelUpCost,
  workerStatsForLevel,
} from '@helpers/worker/worker-progression';
import { workerLevelUp } from '@helpers/worker/worker-progression.ui';
import { workerRecall } from '@helpers/worker/worker-travel';
import {
  isWorldNodeTypeRemoved,
  kingdomNodeGet,
  worldNodeByName,
} from '@helpers/world-node/world-nodes';
import type {
  CostItem,
  ItemContent,
  RecipeContent,
  WorkerContent,
  WorkerId,
  WorkerState,
  WorkerStatusCrafting,
  WorldNodeEntry,
} from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { AnimationService } from '@services/animation.service';

type WorkerEntry = {
  id: WorkerId;
  content: WorkerContent;
  state: WorkerState;
};

type EntryStatusDisplay = {
  label: string;
  locationEntry?: WorldNodeEntry;
};

@Component({
  selector: 'app-play-kingdom-workers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    ContentDescriptionPipe,
    ContentNamePipe,
    FFFocusOnChangeDirective,
    FFBlankSlateComponent,
    FFCardPageComponent,
    ButtonKingdomBackComponent,
    FFAtlasAnimationComponent,
    FFBarProgressComponent,
    FFTextNumberTweenComponent,
    FFIconComponent,
    SpriteNodeComponent,
    DecimalPipe,
    TippyDirective,
    FFSlotIconBlankComponent,
    FFListRowDirective,
    FFSfxDirective,
    FFButtonComponent,
    FFSpotlightTargetDirective,
    RowCurrencyCostComponent,
    PanelKingdomWorkersAssignmentNodeComponent,
    PanelKingdomWorkersAssignmentCraftComponent,
  ],
  templateUrl: './play-kingdom-workers.component.html',
  styleUrl: './play-kingdom-workers.component.scss',
})
export class PlayKingdomWorkersComponent {
  private anim = inject(AnimationService);

  public entries = computed<WorkerEntry[]>(() => {
    const discovered = discoveredWorkersState();
    const workers = workersState();

    return (Object.keys(discovered) as WorkerId[])
      .map((id) => {
        const content = getEntry<WorkerContent>(id);
        const state = workers[id];
        return content && state ? { id, content, state } : undefined;
      })
      .filter((entry): entry is WorkerEntry => !!entry);
  });

  public canGather = computed(() => !isWorldNodeTypeRemoved('GatherNode'));

  public busyCount = computed(
    () =>
      this.entries().filter((e) => e.state.status.kind !== 'AtDuchy').length,
  );

  public selectedEntry = computed(() => {
    const entries = this.entries();
    const selectedId = workersSelectedWorkerId();
    return entries.find((e) => e.id === selectedId) ?? entries.at(0);
  });

  public selectedStats = computed(() => {
    const entry = this.selectedEntry();
    if (!entry) return undefined;
    return kingdomWorkerStatsForLevel(entry.content, entry.state.level);
  });

  public capacityDisplay = computed(() =>
    Math.floor(this.selectedStats()?.capacity ?? 0),
  );

  public stamina = computed(() =>
    Math.floor(this.selectedStats()?.stamina ?? 0),
  );

  public statusLabel = computed(() => {
    const entry = this.selectedEntry();
    if (!entry) return '';

    const status = entry.state.status;
    switch (status.kind) {
      case 'AtDuchy':
        return t('playKingdomWorkers.atTheDuchy');
      case 'Crafting':
        return this.craftingLabel(entry.id, status);
      case 'TravelingTo': {
        const remaining = travelTicksRemaining(
          status.path,
          entry.state.location,
          status.ticksIntoStep,
        );
        return t('playKingdomWorkers.travelingToRemaining', {
          nodeName: nodeNameText(status.nodeName),
          remaining: formatDuration(remaining),
        });
      }
      case 'Gathering': {
        const item = getEntry<ItemContent>(status.itemId);
        return t('playKingdomWorkers.gatheringAt', {
          nodeName: nodeNameText(status.nodeName),
          gathered: status.itemsGathered,
          capacity: this.capacityDisplay(),
          item: item ? contentName(item) : '???',
        });
      }
      case 'TravelingBack': {
        const remaining = travelTicksRemaining(
          status.path,
          entry.state.location,
          status.ticksIntoStep,
        );
        return t('playKingdomWorkers.returningToTheDuchy', {
          remaining: formatDuration(remaining),
        });
      }
    }
  });

  public canRecall = computed(() => {
    const state = this.selectedEntry()?.state;
    const status = state?.status.kind;
    if (status === 'TravelingTo' || status === 'Gathering') return true;
    if (status === 'Crafting') return true;
    return (
      status === 'TravelingBack' &&
      !!state?.assignment &&
      'recipeId' in state.assignment
    );
  });

  public levelUpCost = computed(() => {
    const entry = this.selectedEntry();
    return entry ? workerLevelUpCost(entry.state.level) : 0;
  });

  public canLevelUp = computed(() => {
    const entry = this.selectedEntry();
    return !!entry && workerIsReadyToLevelUp(entry.state);
  });

  public levelUpCostDisplay = computed<CostItem[]>(() => [
    {
      itemId: goldCoinId(),
      required: this.levelUpCost(),
    },
  ]);

  // Short per-entry status + the node the worker is currently at (or heading to), for the worker list row.
  public entryStatusDisplay(entry: WorkerEntry): EntryStatusDisplay {
    const status = entry.state.status;
    switch (status.kind) {
      case 'AtDuchy':
        return {
          label: t('playKingdomWorkers.atTheDuchy'),
          locationEntry: kingdomNodeGet(),
        };
      case 'Crafting':
        return {
          label: status.materialsHeld
            ? t('playKingdomWorkers.crafting')
            : t('playKingdomWorkers.waitingForMaterials'),
          locationEntry: kingdomNodeGet(),
        };
      case 'TravelingTo': {
        const remaining = travelTicksRemaining(
          status.path,
          entry.state.location,
          status.ticksIntoStep,
        );
        return {
          label: `Traveling... (${formatDuration(remaining)})`,
          locationEntry: worldNodeByName(status.nodeName),
        };
      }
      case 'Gathering': {
        const capacity = workerStatsForLevel(
          entry.content,
          entry.state.level,
        ).capacity;
        const verb = isWorkerCombatNode(status.nodeName)
          ? 'Fighting'
          : 'Gathering';
        return {
          label: `${verb}... (${status.itemsGathered}/${Math.floor(capacity)})`,
          locationEntry: worldNodeByName(status.nodeName),
        };
      }
      case 'TravelingBack': {
        const remaining = travelTicksRemaining(
          status.path,
          entry.state.location,
          status.ticksIntoStep,
        );
        return {
          label: `Returning... (${formatDuration(remaining)})`,
          locationEntry: kingdomNodeGet(),
        };
      }
    }
  }

  public selectWorker(id: WorkerId): void {
    workersSelectedWorkerId.set(id);
  }

  private craftingLabel(
    workerId: WorkerId,
    status: WorkerStatusCrafting,
  ): string {
    const recipe = getEntry<RecipeContent>(status.recipeId);
    const name = recipe ? contentName(recipe) : '???';
    if (!status.materialsHeld)
      return t('playKingdomWorkers.waitingForMaterials2', { name });

    const remaining = workerCraftRemainingTicks(workerId);
    return t('playKingdomWorkers.craftingRemaining', {
      name,
      remaining: remaining !== undefined ? formatDuration(remaining) : '?',
    });
  }

  public recall(): void {
    const entry = this.selectedEntry();
    if (!entry) return;
    workerRecall(entry.id);
  }

  public levelUp(event: MouseEvent): void {
    const entry = this.selectedEntry();
    if (!entry) return;
    void workerLevelUp(entry.id);
    this.anim.levelUp(event.currentTarget as HTMLElement);
  }
}
