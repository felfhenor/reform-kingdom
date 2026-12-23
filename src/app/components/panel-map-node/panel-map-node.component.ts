import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
} from '@angular/core';
import { BackdropNodeComponent } from '@components/backdrop-node/backdrop-node.component';
import { BarTownReputationComponent } from '@components/bar-town-reputation/bar-town-reputation.component';
import { ButtonWishlistComponent } from '@components/button-wishlist/button-wishlist.component';
import { ButtonWorldNodeDevelopComponent } from '@components/button-world-node-develop/button-world-node-develop.component';
import { PanelMapNodeActionsCaravanComponent } from '@components/panel-map-node-actions-caravan/panel-map-node-actions-caravan.component';
import { PanelMapNodeActionsExchangeComponent } from '@components/panel-map-node-actions-exchange/panel-map-node-actions-exchange.component';
import { PanelMapNodeActionsExploreComponent } from '@components/panel-map-node-actions-explore/panel-map-node-actions-explore.component';
import { PanelMapNodeActionsOutpostComponent } from '@components/panel-map-node-actions-outpost/panel-map-node-actions-outpost.component';
import { PanelMapNodeActionsShrineComponent } from '@components/panel-map-node-actions-shrine/panel-map-node-actions-shrine.component';
import { PanelMapNodeActionsTownComponent } from '@components/panel-map-node-actions-town/panel-map-node-actions-town.component';
import { PanelMapNodeActionsTrainerComponent } from '@components/panel-map-node-actions-trainer/panel-map-node-actions-trainer.component';
import { PanelMapNodeBadgesCaravanComponent } from '@components/panel-map-node-badges-caravan/panel-map-node-badges-caravan.component';
import { PanelMapNodeBadgesExploreComponent } from '@components/panel-map-node-badges-explore/panel-map-node-badges-explore.component';
import { PanelMapNodeBadgesGateComponent } from '@components/panel-map-node-badges-gate/panel-map-node-badges-gate.component';
import { PanelMapNodeBadgesGatherComponent } from '@components/panel-map-node-badges-gather/panel-map-node-badges-gather.component';
import { PanelMapNodeBadgesTownComponent } from '@components/panel-map-node-badges-town/panel-map-node-badges-town.component';
import { PanelMapNodeLegendShrineComponent } from '@components/panel-map-node-legend-shrine/panel-map-node-legend-shrine.component';
import { PanelMapNodeStatusEncounterComponent } from '@components/panel-map-node-status-encounter/panel-map-node-status-encounter.component';
import { PanelMapNodeStatusGatherComponent } from '@components/panel-map-node-status-gather/panel-map-node-status-gather.component';
import { SlotCompletionRewardComponent } from '@components/slot-completion-reward/slot-completion-reward.component';
import { SlotGatherMaterialComponent } from '@components/slot-gather-material/slot-gather-material.component';
import { SpriteNodeComponent } from '@components/sprite-node/sprite-node.component';
import {
  FF_GAMEPAD_PRIORITY,
  FFButtonCloseComponent,
  FFButtonComponent,
  ffGamepadOn,
  FFPadActionDirective,
  TippyDirective,
} from '@felfhenor/ui';
import { caravanBrandName } from '@helpers/caravan/caravan';
import {
  decreeAutoFarmAvailable,
  decreeAutoFarmIsActive,
  decreeAutoFarmStart,
  decreeAutoFarmStop,
} from '@helpers/decree/decree-auto-farm.ui';
import { teleportIsDemoLocked } from '@helpers/demo/demo';
import { encounterStartFight } from '@helpers/encounter/encounter';
import { encounterRandomStartFight } from '@helpers/encounter/encounter-random-combat';
import { rangeLabel } from '@helpers/engine/leveled-range';
import { notifySuccess } from '@helpers/engine/notify';
import { formatDuration } from '@helpers/engine/timer';
import {
  caravanTradeOpen,
  exchangeNodeOpen,
  happeningChoiceOpen,
  mapNodeDeselect,
  outpostTeleportOpen,
  selectedMapNode,
  setGamePlayView,
  townOpen,
  trainerVisitOpen,
  worldMapView,
} from '@helpers/engine/ui';
import { canPartyTravel, travelStart } from '@helpers/hero/travel';
import { travelCanStartTo } from '@helpers/hero/travel.ui';
import { travelTicksRemaining } from '@helpers/hero/travel-progress';
import { t } from '@helpers/i18n/i18n';
import { contentName, nodeNameText } from '@helpers/i18n/i18n-content';
import {
  canEnterGatherNode,
  gatheringProgressFraction,
} from '@helpers/item/gathering';
import { rewardDisplayOrder } from '@helpers/item/loot';
import { travelRouteTo } from '@helpers/pathfinding/pathfinding-travel';
import {
  worldCurrentLocationState,
  worldGatheringState,
  worldTravelState,
} from '@helpers/state-game';
import { homeNodeSet } from '@helpers/town/town-spawn.ui';
import { worldNodeBackground } from '@helpers/world-node/world-node-background.ui';
import {
  worldNodeCaravanIsAvailable,
  worldNodeCaravanVisitedTraderName,
} from '@helpers/world-node/world-node-caravan.ui';
import { worldNodeDescription } from '@helpers/world-node/world-node-content.ui';
import { worldNodeExploreRandomIsAvailable } from '@helpers/world-node/world-node-encounter';
import { worldNodeGatherMaterialIds } from '@helpers/world-node/world-node-gathering-discovery';
import { worldNodeLevel } from '@helpers/world-node/world-node-level';
import { worldNodeOutpostLevel } from '@helpers/world-node/world-node-outpost';
import { worldNodeCompletionRewards } from '@helpers/world-node/world-node-rewards';
import { worldNodeShrineLevel } from '@helpers/world-node/world-node-shrine';
import { shrinePray } from '@helpers/world-node/world-node-shrine.ui';
import {
  worldNodeInteractionKind,
  worldNodeLevelRange,
} from '@helpers/world-node/world-node-status';
import { worldNodeDifficultyTier } from '@helpers/world-node/world-node-status.ui';
import { worldNodeViewableArrival } from '@helpers/world-node/world-node-view';
import {
  isWorldNodeCollectibleGateMet,
  worldNodeCaravan,
  worldNodeCollectibleGate,
  worldNodeEncounter,
  worldNodeEncounterRandom,
  worldNodeExchange,
  worldNodeGathering,
  worldNodeOutpost,
  worldNodeShrine,
  worldNodeTown,
  worldNodeTrainer,
} from '@helpers/world-node/world-nodes';
import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { gameTreasureMap } from '@ng-icons/game-icons';
import { TPipe } from '@pipes/t.pipe';
import { sortBy } from 'es-toolkit/compat';

@Component({
  selector: 'app-panel-map-node',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    NgIconComponent,
    NgTemplateOutlet,
    FFButtonComponent,
    FFPadActionDirective,
    BackdropNodeComponent,
    TippyDirective,
    BarTownReputationComponent,
    FFButtonCloseComponent,
    ButtonWishlistComponent,
    SlotCompletionRewardComponent,
    SlotGatherMaterialComponent,
    PanelMapNodeActionsCaravanComponent,
    PanelMapNodeActionsExploreComponent,
    ButtonWorldNodeDevelopComponent,
    PanelMapNodeActionsOutpostComponent,
    PanelMapNodeActionsShrineComponent,
    PanelMapNodeLegendShrineComponent,
    PanelMapNodeActionsTownComponent,
    PanelMapNodeActionsTrainerComponent,
    PanelMapNodeActionsExchangeComponent,
    PanelMapNodeBadgesCaravanComponent,
    PanelMapNodeBadgesExploreComponent,
    PanelMapNodeBadgesGateComponent,
    PanelMapNodeBadgesGatherComponent,
    PanelMapNodeBadgesTownComponent,
    PanelMapNodeStatusEncounterComponent,
    PanelMapNodeStatusGatherComponent,
    SpriteNodeComponent,
  ],
  providers: [provideIcons({ gameTreasureMap })],
  templateUrl: './panel-map-node.component.html',
  styleUrl: './panel-map-node.component.scss',
})
export class PanelMapNodeComponent {
  public readonly worldMapView = worldMapView;

  // A happening slot empties under the party once it's resolved.
  public node = computed(() => {
    const entry = selectedMapNode();
    return entry && isWorldNodeCollectibleGateMet(entry) ? entry : undefined;
  });

  public gatherNodeLevel = computed(() => {
    const entry = this.node();
    return entry && this.isGatherNode() ? worldNodeLevel(entry.nodeName) : 0;
  });

  public shrineLevel = computed(() => {
    const entry = this.node();
    return entry && this.isShrineNode()
      ? worldNodeShrineLevel(entry.nodeName)
      : 0;
  });

  public outpostLevel = computed(() => {
    const entry = this.node();
    return entry && this.isOutpostNode()
      ? worldNodeOutpostLevel(entry.nodeName)
      : 0;
  });

  public displayName = computed(() => {
    const entry = this.node();
    if (!entry) return '';

    if (this.isCaravanNode()) return caravanBrandName(entry.nodeName);
    const town = this.isTownNode() ? worldNodeTown(entry) : undefined;
    if (town) return contentName(town);

    const name = nodeNameText(entry.nodeName);

    let level = 0;
    if (this.isGatherNode()) level = this.gatherNodeLevel();
    if (this.isShrineNode()) level = this.shrineLevel();
    if (this.isOutpostNode()) level = this.outpostLevel();
    return level > 0 ? `${name} +${level}` : name;
  });

  public levelLabel = computed(() => {
    const entry = this.node();
    const levelRange = entry ? worldNodeLevelRange(entry) : undefined;
    return levelRange ? rangeLabel(levelRange) : '-';
  });

  public levelBadgeClass = computed(() => {
    if (!this.meetsGatherLevelRequirement()) return 'badge-error';

    const entry = this.node();
    const difficulty = entry ? worldNodeDifficultyTier(entry) : undefined;
    return difficulty ? `badge-difficulty-${difficulty}` : 'badge-data';
  });

  public background = computed(() => {
    const entry = this.node();
    return entry ? worldNodeBackground(entry) : undefined;
  });

  public description = computed(() => {
    const entry = this.node();
    return entry ? worldNodeDescription(entry) : undefined;
  });

  public gatherMaterialIds = computed(() => {
    const entry = this.node();
    return entry ? worldNodeGatherMaterialIds(entry) : [];
  });

  public completionRewards = computed(() => {
    const entry = this.node();
    if (!entry) return [];

    return sortBy(worldNodeCompletionRewards(entry), [rewardDisplayOrder]);
  });

  public meetsGatherLevelRequirement = computed(() => {
    const entry = this.node();
    return !entry || canEnterGatherNode(entry.nodeName);
  });

  public isCaravanNode = computed(() => {
    const entry = this.node();
    return !!entry && !!worldNodeCaravan(entry);
  });

  public caravanTraderName = computed(() => {
    const entry = this.node();
    return entry && this.isCaravanNode()
      ? worldNodeCaravanVisitedTraderName(entry)
      : undefined;
  });

  public canAutoFarm = computed(() => {
    const entry = this.node();
    return !!entry && decreeAutoFarmAvailable(entry);
  });

  public isAutoFarming = computed(() => {
    const entry = this.node();
    return !!entry && decreeAutoFarmIsActive(entry.nodeName);
  });

  public isGatherNode = computed(() => {
    const entry = this.node();
    return !!entry && !!worldNodeGathering(entry);
  });

  public isShrineNode = computed(() => {
    const entry = this.node();
    return !!entry && !!worldNodeShrine(entry);
  });

  public isOutpostNode = computed(() => {
    const entry = this.node();
    return !!entry && !!worldNodeOutpost(entry);
  });

  public isTrainerNode = computed(() => {
    const entry = this.node();
    return !!entry && !!worldNodeTrainer(entry);
  });

  public exchangeNode = computed(() => {
    const entry = this.node();
    return entry ? worldNodeExchange(entry) : undefined;
  });

  public isChoiceNode = computed(() => {
    const entry = this.node();
    return !!entry && worldNodeInteractionKind(entry) === 'Choice';
  });

  public isExploreNode = computed(() => {
    const entry = this.node();
    return (
      !!entry &&
      (!!worldNodeEncounter(entry) || !!worldNodeEncounterRandom(entry))
    );
  });

  public isTownNode = computed(() => {
    const entry = this.node();
    return !!entry && !!worldNodeTown(entry);
  });

  public isDemoLocked = computed(() => {
    const entry = this.node();
    return !!entry && teleportIsDemoLocked(entry);
  });

  public isGateNode = computed(() => {
    const entry = this.node();
    return !!entry && !!worldNodeCollectibleGate(entry);
  });

  public isKingdomNode = computed(
    () => this.node()?.nodeData.type === 'Kingdom',
  );

  public townId = computed(() => {
    const entry = this.node();
    return entry ? worldNodeTown(entry)?.id : undefined;
  });

  public meetsCaravanAvailability = computed(() => {
    const entry = this.node();
    if (!entry || !worldNodeCaravan(entry)) return true;

    return worldNodeCaravanIsAvailable(entry);
  });

  public isGatheringHere = computed(() => {
    const entry = this.node();
    const gathering = worldGatheringState();
    return (
      !!entry &&
      gathering.status === 'Gathering' &&
      gathering.nodeName === entry.nodeName
    );
  });

  public gatherProgressPercent = computed(() =>
    Math.round(gatheringProgressFraction() * 100),
  );

  private travelPath = computed(() => {
    const entry = this.node();
    return entry ? travelRouteTo(entry.nodeName)?.path : undefined;
  });

  public travelTime = computed(() => {
    const path = this.travelPath();
    if (!path) return undefined;

    return formatDuration(
      travelTicksRemaining(path, worldCurrentLocationState()),
    );
  });

  private travelState = computed(() => worldTravelState());

  public isAtNode = computed(
    () =>
      this.travelPath()?.length === 0 && this.travelState().status === 'Idle',
  );

  public canReExplore = computed(() => {
    const entry = this.node();
    if (!entry || !this.isAtNode() || !canPartyTravel()) return false;

    if (worldNodeEncounter(entry)) return true;

    return (
      !!worldNodeEncounterRandom(entry) &&
      worldNodeExploreRandomIsAvailable(entry)
    );
  });

  public canTravelHere = computed(() => {
    const entry = this.node();
    return entry ? travelCanStartTo(entry) : false;
  });

  public viewArrival = computed(() => {
    const entry = this.node();
    return entry ? worldNodeViewableArrival(entry) : undefined;
  });

  constructor() {
    // Element-bound: the world (and this panel) stays mounted but invisible under other views.
    ffGamepadOn('back', () => this.close(), {
      element: inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
      priority: FF_GAMEPAD_PRIORITY.pageMode,
      enabled: () => !!this.node(),
      label: () => t('gamepad.close'),
    });
  }

  public toggleAutoFarm(): void {
    const entry = this.node();
    if (!entry) return;

    if (this.isAutoFarming()) {
      decreeAutoFarmStop(entry.nodeName);
      return;
    }

    decreeAutoFarmStart(entry.nodeName);
  }

  public travel(): void {
    const entry = this.node();
    if (!entry) return;

    if (travelStart(entry.nodeName)) {
      this.close();
    }
  }

  public reExplore(): void {
    const entry = this.node();
    if (!entry) return;

    const encounter = worldNodeEncounter(entry);
    if (encounter) {
      encounterStartFight(encounter.id, 0, entry.nodeName);
      return;
    }

    if (worldNodeEncounterRandom(entry)) {
      encounterRandomStartFight(entry, 0);
    }
  }

  public openTrade(): void {
    const entry = this.node();
    if (!entry) return;

    caravanTradeOpen(entry);
  }

  public visitTrainer(): void {
    const entry = this.node();
    if (!entry) return;

    trainerVisitOpen(entry);
  }

  public openChoice(): void {
    const entry = this.node();
    if (!entry) return;

    happeningChoiceOpen(entry);
  }

  public openExchange(): void {
    const entry = this.node();
    if (!entry) return;

    exchangeNodeOpen(entry);
  }

  public openTown(): void {
    const entry = this.node();
    if (!entry) return;

    townOpen(entry);
  }

  public visitKingdom(): void {
    setGamePlayView('kingdom');
  }

  public async prayShrine(): Promise<void> {
    const entry = this.node();
    if (!entry) return;

    if (await shrinePray(entry.nodeName)) {
      notifySuccess(t('panelMapNode.youPrayAtThe'));
    }
  }

  public openOutpostTeleport(): void {
    const entry = this.node();
    if (!entry) return;

    outpostTeleportOpen(entry);
  }

  public setOutpostHome(): void {
    const entry = this.node();
    if (!entry) return;

    void homeNodeSet(entry);
    notifySuccess(
      t('panelMapNode.isNowYourHome', {
        nodeName: nodeNameText(entry.nodeName),
      }),
    );
  }

  public close(): void {
    mapNodeDeselect();
  }
}
