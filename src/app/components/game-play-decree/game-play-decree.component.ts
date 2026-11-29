import { FFButtonComponent } from '@ff/components/button/button.component';
import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import { contentName, nodeNameText } from '@helpers/i18n/i18n-content';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { FFInputService } from '@ff/input/ff-input.service';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';
import { FFInputPromptComponent } from '@ff/components/input-prompt/input-prompt.component';
import { FFFocusRowDirective } from '@ff/focus/ff-focus-row.directive';
import type { FFReorderMove } from '@ff/interfaces/ff-input';
import { FF_GAMEPAD_PRIORITY } from '@ff/input/ff-gamepad-priority';
import { ffGamepadConfirmFirst } from '@ff/input/ff-gamepad-helpers';
import { FFReorderItemDirective } from '@ff/controls/ff-reorder-item.directive';
import { FFReorderListDirective } from '@ff/controls/ff-reorder-list.directive';
import { FFStepperDirective } from '@ff/controls/ff-stepper.directive';
import { FFSelectDirective } from '@ff/controls/ff-select.directive';
import type { CdkDragDrop } from '@angular/cdk/drag-drop';
import { DragDropModule } from '@angular/cdk/drag-drop';
import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  viewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FFCardPageComponent } from '@ff/components/card-page/card-page.component';
import { FFIconComponent } from '@ff/components/icon/icon.component';
import { OptionRewardComponent } from '@components/option-reward/option-reward.component';
import { OptionWorldNodeComponent } from '@components/option-world-node/option-world-node.component';
import { RowDecreeClauseComponent } from '@components/row-decree-clause/row-decree-clause.component';
import { FFListReflowDragDirective } from '@ff/motion/ff-list-reflow-drag.directive';
import { FFListReflowDirective } from '@ff/motion/ff-list-reflow.directive';
import { HIGH_RISK_LEVELS_ABOVE_PARTY } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import {
  autoModeIsEnabled,
  autoModeToggle,
} from '@helpers/decree/auto-mode-state';
import {
  decreeCappedClauseCount,
  decreeClauseAdd,
  decreeClauseCap,
  decreeClauseConflicts,
  decreeClauseReorder,
  decreeClauses,
  decreeClauseSetEnabled,
  decreePinnedClauseCount,
  decreeWaitForFullEnergyBeforeCombat,
  decreeWaitForFullHealthBeforeCombat,
  isAutoFarmClause,
} from '@helpers/decree/decree';
import {
  exploreNodeFarmOptions,
  exploreNodeFarmOptionsFor,
  farmableRewardOptions,
  farmNodeActiveWarning,
  farmNodeRewardOptions,
} from '@helpers/decree/decree-farm-node.ui';
import {
  decreeActiveClauseId,
  decreeClauseRemove,
  decreeClauseUpdate,
  decreeSetWaitForFullEnergyBeforeCombat,
  decreeSetWaitForFullHealthBeforeCombat,
} from '@helpers/decree/decree.ui';
import { RISK_BAND_DIFFICULTY } from '@helpers/engine/difficulty-tier';
import { uiScaleCurrent } from '@helpers/engine/ui-scale.ui';
import { homeNodeGet } from '@helpers/town/town-spawn';
import { visitedTowns } from '@helpers/town/town-visit.ui';
import {
  gatherableDiscoveredMaterialIds,
  gatherNodeFarmOptions,
  gatherNodeFarmOptionsFor,
  gatherNodeMaterialIds,
} from '@helpers/world-node/world-node-gathering-discovery.ui';
import { rewardKey } from '@helpers/world-node/world-node-rewards';
import { combatAutomationLockedReason } from '@helpers/combat/combat-manual.ui';
import {
  isWorldNodeTypeRemoved,
  worldNodeByName,
  worldNodeTown,
} from '@helpers/world-node/world-nodes';
import type {
  DecreeClause,
  DecreeClauseAction,
  DecreeClauseId,
  DecreeRiskLevel,
  DifficultyTier,
  FarmNodeRewardOption,
  ItemContent,
  MaterialId,
  RewardContentInfo,
  TownContent,
} from '@interfaces';
import {
  NgLabelTemplateDirective,
  NgOptionTemplateDirective,
  NgSelectComponent,
} from '@ng-select/ng-select';
import { TippyDirective } from '@ngneat/helipopper';
import { AnimationService } from '@services/animation.service';
import { sortBy } from 'es-toolkit/compat';
import { FFIconHelpComponent } from '@ff/components/icon-help/icon-help.component';
import { FFBadgeCountComponent } from '@ff/components/badge-count/badge-count.component';
import { FFCardSectionComponent } from '@ff/components/card-section/card-section.component';

// Alternate pick orders for existing clauses: GatherFromNode is node-first GatherMaterial, FarmMaterial is reward-first FarmNode.
// AutoFarmNode is node-panel only, never drafted here.
type ClauseDraftType = Exclude<DecreeClauseAction['type'], 'AutoFarmNode'>;
type ClauseFormType = ClauseDraftType | 'GatherFromNode' | 'FarmMaterial';

function clauseTypeOf(formType: ClauseFormType): ClauseDraftType {
  if (formType === 'GatherFromNode') return 'GatherMaterial';
  if (formType === 'FarmMaterial') return 'FarmNode';
  return formType;
}

const CLAUSE_TYPE_OPTIONS: {
  value: ClauseFormType;
  label: string;
}[] = [
  {
    value: 'GatherMaterial',
    get label() {
      return t('gamePlayDecree.gatherMaterial');
    },
  },
  {
    value: 'GatherFromNode',
    get label() {
      return t('gamePlayDecree.gatherFromLocation');
    },
  },
  {
    value: 'FarmNode',
    get label() {
      return t('gamePlayDecree.farmLocation');
    },
  },
  {
    value: 'FarmMaterial',
    get label() {
      return t('gamePlayDecree.farmMaterial');
    },
  },
  {
    value: 'FinishUnfinishedAreas',
    get label() {
      return t('gamePlayDecree.finishUnfinishedAreas');
    },
  },
  {
    value: 'LevelUpParty',
    get label() {
      return t('gamePlayDecree.levelUpParty');
    },
  },
  {
    value: 'DefendTowns',
    get label() {
      return t('gamePlayDecree.defendTowns');
    },
  },
];

type RiskToleranceOption = {
  value: DecreeRiskLevel;
  label: string;
  difficulty: DifficultyTier;
  description: string;
};

type MaterialOption = RewardContentInfo & { id: MaterialId };

const DEFAULT_DECREE_GATHER_QUANTITY = 100;

const RISK_TOLERANCE_OPTIONS: RiskToleranceOption[] = [
  {
    value: 'Low',
    get label() {
      return t('gamePlayDecree.low');
    },
    difficulty: RISK_BAND_DIFFICULTY.Low,
    get description() {
      return t('gamePlayDecree.lowRiskDescription');
    },
  },
  {
    value: 'Medium',
    get label() {
      return t('gamePlayDecree.medium');
    },
    difficulty: RISK_BAND_DIFFICULTY.Medium,
    get description() {
      return t('gamePlayDecree.mediumRiskDescription');
    },
  },
  {
    value: 'High',
    get label() {
      return t('gamePlayDecree.high');
    },
    difficulty: RISK_BAND_DIFFICULTY.High,
    get description() {
      return t('gamePlayDecree.highRiskDescription', {
        levels: HIGH_RISK_LEVELS_ABOVE_PARTY,
      });
    },
  },
];

function materialOptionsFor(ids: MaterialId[]): MaterialOption[] {
  return sortBy(
    ids
      .map((id) => getEntry<ItemContent>(id))
      .filter((item): item is ItemContent => !!item)
      .map((item) => ({
        id: item.id as MaterialId,
        name: contentName(item),
        sprite: item.sprite,
        spritesheet: 'item',
      })),
    (item) => item.name,
  );
}

@Component({
  selector: 'app-game-play-decree',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    FFCardSectionComponent,
    FFBadgeCountComponent,
    FFIconHelpComponent,
    TPipe,
    ContentNamePipe,
    SweetAlert2Module,
    FFInputPromptComponent,
    FFFocusRowDirective,
    FFReorderItemDirective,
    FFReorderListDirective,
    FFStepperDirective,
    FFSelectDirective,
    FFCardPageComponent,
    FFListReflowDirective,
    FFListReflowDragDirective,
    FormsModule,
    NgSelectComponent,
    NgOptionTemplateDirective,
    NgLabelTemplateDirective,
    DragDropModule,
    RowDecreeClauseComponent,
    OptionRewardComponent,
    OptionWorldNodeComponent,
    FFIconComponent,
    TippyDirective,
  ],
  templateUrl: './game-play-decree.component.html',
})
export class GamePlayDecreeComponent {
  private anim = inject(AnimationService);

  private readonly ffInput = inject(FFInputService);

  private removeSwal = viewChild<SwalComponent>('removeSwal');

  public readonly reorderPriority = FF_GAMEPAD_PRIORITY.popover;

  public uiScale = uiScaleCurrent;

  public readonly clauseTypeOptions = sortBy(
    isWorldNodeTypeRemoved('GatherNode')
      ? CLAUSE_TYPE_OPTIONS.filter(
          (option) => clauseTypeOf(option.value) !== 'GatherMaterial',
        )
      : CLAUSE_TYPE_OPTIONS,
    'label',
  );
  public readonly riskToleranceOptions = RISK_TOLERANCE_OPTIONS;

  public draftFormType = signal<ClauseFormType>(
    this.clauseTypeOptions.some((option) => option.value === 'GatherMaterial')
      ? 'GatherMaterial'
      : this.clauseTypeOptions[0].value,
  );
  public draftMaterialId = signal<MaterialId | undefined>(undefined);
  public draftNodeName = signal<string | undefined>(undefined);
  public draftRewardKey = signal<string | undefined>(undefined);
  public draftTargetQuantity = signal<number>(DEFAULT_DECREE_GATHER_QUANTITY);
  public draftRiskTolerance = signal<DecreeRiskLevel>('Medium');
  // Undefined = "any town"
  public draftTownName = signal<string | undefined>(undefined);
  public editingClauseId = signal<DecreeClauseId | undefined>(undefined);

  public isAutoFarmClause = isAutoFarmClause;

  public autoModeEnabled = computed(() => autoModeIsEnabled());
  public waitForFullHealthBeforeCombat = computed(() =>
    decreeWaitForFullHealthBeforeCombat(),
  );
  public waitForFullEnergyBeforeCombat = computed(() =>
    decreeWaitForFullEnergyBeforeCombat(),
  );
  public clauses = computed(() => decreeClauses());
  public cappedClauseCount = computed(() => decreeCappedClauseCount());
  public clauseCap = computed(() => decreeClauseCap());
  public isClauseCapReached = computed(
    () => this.cappedClauseCount() >= this.clauseCap(),
  );
  public pinnedClauseCount = computed(() =>
    decreePinnedClauseCount(this.clauses()),
  );
  public activeClauseId = computed(() => decreeActiveClauseId());

  public homeDisplayName = computed(() => {
    const home = homeNodeGet();
    if (!home) return t('gamePlayDecree.theDuchy');
    const town = worldNodeTown(home);
    return town ? contentName(town) : nodeNameText(home.nodeName);
  });

  public materialOptions = computed<MaterialOption[]>(() => {
    if (this.isGatherByMaterial()) {
      return materialOptionsFor(gatherableDiscoveredMaterialIds());
    }

    const nodeName = this.draftNodeName();
    const currentMaterialId = this.draftMaterialId();
    const ids = nodeName ? gatherNodeMaterialIds(nodeName) : [];
    const scopedIds =
      currentMaterialId && !ids.includes(currentMaterialId)
        ? [...ids, currentMaterialId]
        : ids;

    return materialOptionsFor(scopedIds);
  });

  public exploreNodeOptions = computed(() => {
    if (!this.isFarmByReward()) return exploreNodeFarmOptions();
    const key = this.draftRewardKey();
    return key ? exploreNodeFarmOptionsFor(key) : [];
  });
  public draftFarmNodeWarning = computed(() => {
    const nodeName = this.draftNodeName();
    return this.draftType() === 'FarmNode' && nodeName
      ? farmNodeActiveWarning(nodeName)
      : undefined;
  });
  public gatherNodeOptions = computed(() => {
    if (!this.isGatherByMaterial()) return gatherNodeFarmOptions();
    const materialId = this.draftMaterialId();
    return materialId ? gatherNodeFarmOptionsFor(materialId) : [];
  });
  public draftType = computed(() => clauseTypeOf(this.draftFormType()));
  public isGatherByMaterial = computed(
    () => this.draftFormType() === 'GatherMaterial',
  );
  public isFarmByReward = computed(
    () => this.draftFormType() === 'FarmMaterial',
  );

  public townOptions = computed(() =>
    sortBy(visitedTowns(), (town) => contentName(town)).map((town) => {
      const lockedReason = combatAutomationLockedReason(
        worldNodeByName(town.name)?.mapName ?? '',
      );
      return { ...town, disabled: !!lockedReason, lockedReason };
    }),
  );

  public rewardOptions = computed<FarmNodeRewardOption[]>(() => {
    if (this.isFarmByReward()) return farmableRewardOptions();
    const nodeName = this.draftNodeName();
    return nodeName ? sortBy(farmNodeRewardOptions(nodeName), 'name') : [];
  });

  // Keyed by a stable string rather than the reward object, so it can drive ng-select's bindValue.
  public selectedRewardOption = computed(() =>
    this.rewardOptions().find((option) => option.key === this.draftRewardKey()),
  );
  public isEditing = computed(() => !!this.editingClauseId());

  public draftAction = computed<DecreeClauseAction | undefined>(() => {
    switch (this.draftType()) {
      case 'GatherMaterial': {
        const materialId = this.draftMaterialId();
        const nodeName = this.draftNodeName();
        return materialId && nodeName
          ? {
              type: 'GatherMaterial',
              materialId,
              nodeName,
              targetQuantity: this.draftTargetQuantity(),
            }
          : undefined;
      }
      case 'FarmNode': {
        const nodeName = this.draftNodeName();
        const reward = this.selectedRewardOption()?.reward;
        return nodeName && reward
          ? {
              type: 'FarmNode',
              nodeName,
              reward,
              targetQuantity: this.draftTargetQuantity(),
            }
          : undefined;
      }
      case 'LevelUpParty':
        return {
          type: 'LevelUpParty',
          riskTolerance: this.draftRiskTolerance(),
        };
      case 'FinishUnfinishedAreas':
        return {
          type: 'FinishUnfinishedAreas',
          riskTolerance: this.draftRiskTolerance(),
        };
      case 'ReturnToKingdom':
        return { type: 'ReturnToKingdom' };
      case 'DefendTowns':
        return {
          type: 'DefendTowns',
          riskTolerance: this.draftRiskTolerance(),
          townName: this.draftTownName(),
        };
    }
  });

  // Excludes the clause being edited, so saving it back unchanged isn't flagged as a duplicate of itself.
  public otherClauses = computed(() =>
    this.clauses().filter((clause) => clause.id !== this.editingClauseId()),
  );

  public isDuplicateDraft = computed(() => {
    const action = this.draftAction();
    return !!action && decreeClauseConflicts(action, this.otherClauses());
  });

  public canAddClause = computed(() => {
    const action = this.draftAction();
    if (!action) return false;
    if (
      (action.type === 'GatherMaterial' || action.type === 'FarmNode') &&
      this.draftTargetQuantity() <= 0
    ) {
      return false;
    }
    if (!this.isEditing() && this.isClauseCapReached()) return false;
    return !this.isDuplicateDraft();
  });

  public toggleAutoMode(): void {
    autoModeToggle(!this.autoModeEnabled());
  }

  public toggleWaitForFullHealthBeforeCombat(): void {
    decreeSetWaitForFullHealthBeforeCombat(
      !this.waitForFullHealthBeforeCombat(),
    );
  }

  public toggleWaitForFullEnergyBeforeCombat(): void {
    decreeSetWaitForFullEnergyBeforeCombat(
      !this.waitForFullEnergyBeforeCombat(),
    );
  }

  // ng-select's (change) emits the full item, not the bindValue-mapped field, so this pulls it out manually.
  public setDraftRiskTolerance(option: RiskToleranceOption): void {
    this.draftRiskTolerance.set(option.value);
  }

  public setDraftType(option: { value: ClauseFormType }): void {
    this.draftFormType.set(option.value);
    this.draftNodeName.set(undefined);
    this.draftMaterialId.set(undefined);
    this.draftRewardKey.set(undefined);
  }

  public setDraftMaterialId(option: MaterialOption | null): void {
    this.draftMaterialId.set(option ? option.id : undefined);
    if (!this.isGatherByMaterial()) return;

    const nodeOptions = this.gatherNodeOptions();
    this.draftNodeName.set(
      nodeOptions.length === 1 && !nodeOptions[0].disabled
        ? nodeOptions[0].nodeName
        : undefined,
    );
  }

  // Keeps the material/reward - it was picked first and scopes these nodes.
  public setDraftScopedNodeName(option: { nodeName: string } | null): void {
    this.draftNodeName.set(option ? option.nodeName : undefined);
  }

  public setDraftNodeName(option: { nodeName: string } | null): void {
    this.draftNodeName.set(option ? option.nodeName : undefined);
    this.draftRewardKey.set(undefined);
    this.draftMaterialId.set(undefined);
  }

  public setDraftReward(option: FarmNodeRewardOption | null): void {
    this.draftRewardKey.set(option ? option.key : undefined);
    if (!this.isFarmByReward()) return;

    const nodeOptions = this.exploreNodeOptions();
    this.draftNodeName.set(
      nodeOptions.length === 1 && !nodeOptions[0].disabled
        ? nodeOptions[0].nodeName
        : undefined,
    );
  }

  public setDraftTownName(option: TownContent | null): void {
    this.draftTownName.set(option ? option.name : undefined);
  }

  public toggleClauseEnabled(clause: DecreeClause): void {
    decreeClauseSetEnabled(clause.id, !clause.enabled);
  }

  public removeClause(clauseId: DecreeClauseId): void {
    if (this.editingClauseId() === clauseId) this.cancelEditClause();
    decreeClauseRemove(clauseId);
  }

  public requestRemoveEditing(): void {
    ffGamepadConfirmFirst(this.ffInput.mode(), this.removeSwal(), () =>
      this.removeEditing(),
    );
  }

  public removeEditing(): void {
    const clauseId = this.editingClauseId();
    if (clauseId) this.removeClause(clauseId);
  }

  public canDropAt = (index: number): boolean =>
    index >= this.pinnedClauseCount();

  public onDrop(event: CdkDragDrop<DecreeClause[]>): void {
    decreeClauseReorder(event.previousIndex, event.currentIndex);
  }

  public reorder(move: FFReorderMove): void {
    decreeClauseReorder(move.fromIndex, move.toIndex);
  }

  public onClauseLeave(event: AnimationCallbackEvent): void {
    this.anim
      .fadeOut(event.target)
      .then(() => event.animationComplete())
      .catch(() => event.animationComplete());
  }

  public startEditClause(clause: DecreeClause): void {
    if (clause.type === 'GatherMaterial') {
      this.editingClauseId.set(clause.id);
      this.draftFormType.set('GatherFromNode');
      this.draftNodeName.set(clause.nodeName);
      this.draftMaterialId.set(clause.materialId);
      this.draftTargetQuantity.set(clause.targetQuantity);
      return;
    }

    if (clause.type === 'FarmNode') {
      this.editingClauseId.set(clause.id);
      this.draftFormType.set('FarmNode');
      this.draftNodeName.set(clause.nodeName);
      this.draftRewardKey.set(rewardKey(clause.reward));
      this.draftTargetQuantity.set(clause.targetQuantity);
      return;
    }

    if (
      clause.type === 'LevelUpParty' ||
      clause.type === 'FinishUnfinishedAreas'
    ) {
      this.editingClauseId.set(clause.id);
      this.draftFormType.set(clause.type);
      this.draftRiskTolerance.set(clause.riskTolerance);
      return;
    }

    if (clause.type === 'DefendTowns') {
      this.editingClauseId.set(clause.id);
      this.draftFormType.set('DefendTowns');
      this.draftRiskTolerance.set(clause.riskTolerance);
      this.draftTownName.set(clause.townName);
    }
  }

  public cancelEditClause(): void {
    this.editingClauseId.set(undefined);
    this.draftMaterialId.set(undefined);
    this.draftNodeName.set(undefined);
    this.draftRewardKey.set(undefined);
    this.draftTargetQuantity.set(DEFAULT_DECREE_GATHER_QUANTITY);
    this.draftRiskTolerance.set('Medium');
    this.draftTownName.set(undefined);
  }

  public submitClause(): void {
    const action = this.draftAction();
    if (!action || !this.canAddClause()) return;

    const editingClauseId = this.editingClauseId();
    const succeeded = editingClauseId
      ? decreeClauseUpdate(editingClauseId, action)
      : decreeClauseAdd(action);

    if (succeeded) {
      this.editingClauseId.set(undefined);
      this.draftTargetQuantity.set(DEFAULT_DECREE_GATHER_QUANTITY);
    }
  }
}
