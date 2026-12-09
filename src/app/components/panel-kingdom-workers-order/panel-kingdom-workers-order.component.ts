import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { OptionRewardComponent } from '@components/option-reward/option-reward.component';
import { OptionWorkerMaterialComponent } from '@components/option-worker-material/option-worker-material.component';
import { OptionWorkerNodeComponent } from '@components/option-worker-node/option-worker-node.component';
import { OptionWorkerRecipeComponent } from '@components/option-worker-recipe/option-worker-recipe.component';
import { PanelKingdomWorkersOrderJobComponent } from '@components/panel-kingdom-workers-order-job/panel-kingdom-workers-order-job.component';
import { SpriteNodeComponent } from '@components/sprite-node/sprite-node.component';
import {
  FFAtlasImageComponent,
  FFButtonComponent,
  FFCardSectionComponent,
  FFSelectDirective,
  FFSlotIconBlankComponent,
  FFStepperDirective,
  TippyDirective,
} from '@felfhenor/ui';
import { getEntry } from '@helpers/content/content';
import { t } from '@helpers/i18n/i18n';
import { workersState } from '@helpers/state-game';
import {
  workerAssignmentCheapestNode,
  workerAssignmentMaterialOptions,
  workerAssignmentNodeOptions,
} from '@helpers/worker/worker-assignment.ui';
import {
  workerAssignCraft,
  workerRecipeOptions,
} from '@helpers/worker/worker-crafting.ui';
import {
  workerCurrentOrder,
  workerOrderCancellable,
  workerOrderDraftSurvives,
  workerOrderMatchesAssignment,
  workerOrderSameJob,
} from '@helpers/worker/worker-order.ui';
import { workerAssign, workerRecall } from '@helpers/worker/worker-travel';
import { isWorldNodeTypeRemoved } from '@helpers/world-node/world-nodes';
import type {
  ItemId,
  RecipeId,
  WorkerAssignment,
  WorkerAssignmentKind,
  WorkerAssignmentMaterialOption,
  WorkerAssignmentMode,
  WorkerAssignmentNodeOption,
  WorkerContent,
  WorkerId,
  WorkerOrderDraft,
} from '@interfaces';
import {
  NgLabelTemplateDirective,
  NgOptionTemplateDirective,
  NgSelectComponent,
} from '@ng-select/ng-select';
import { NodeNamePipe } from '@pipes/node-name.pipe';
import { TPipe } from '@pipes/t.pipe';
import { AnimationService } from '@services/animation.service';

@Component({
  selector: 'app-panel-kingdom-workers-order',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    FFAtlasImageComponent,
    FFSlotIconBlankComponent,
    FFSlotIconBlankComponent,
    FFButtonComponent,
    FFCardSectionComponent,
    FFSelectDirective,
    FFStepperDirective,
    TippyDirective,
    NgSelectComponent,
    NgOptionTemplateDirective,
    NgLabelTemplateDirective,
    OptionRewardComponent,
    OptionWorkerMaterialComponent,
    OptionWorkerNodeComponent,
    OptionWorkerRecipeComponent,
    PanelKingdomWorkersOrderJobComponent,
    SpriteNodeComponent,
    NodeNamePipe,
    TPipe,
  ],
  templateUrl: './panel-kingdom-workers-order.component.html',
  styleUrl: './panel-kingdom-workers-order.component.scss',
})
export class PanelKingdomWorkersOrderComponent {
  private anim = inject(AnimationService);

  public workerId = input.required<WorkerId>();

  public worker = computed(() => workersState()[this.workerId()]);
  public content = computed(() => getEntry<WorkerContent>(this.workerId()));
  public level = computed(() => this.worker()?.level ?? 1);

  public kinds = computed<WorkerAssignmentKind[]>(() =>
    isWorldNodeTypeRemoved('GatherNode')
      ? ['Combat', 'Craft']
      : ['Gather', 'Combat', 'Craft'],
  );

  private assignment = computed<WorkerAssignment | undefined>(
    () => this.worker()?.assignment ?? undefined,
  );

  public currentOrder = computed(() => workerCurrentOrder(this.worker()), {
    equal: workerOrderSameJob,
  });
  public activeKind = computed(() => this.currentOrder()?.kind);

  public draft = linkedSignal<
    { workerId: WorkerId; assignment?: WorkerAssignment },
    WorkerOrderDraft | undefined
  >({
    source: () => ({
      workerId: this.workerId(),
      assignment: this.assignment(),
    }),
    computation: (source, previous) =>
      previous?.source.workerId === source.workerId &&
      workerOrderDraftSurvives(
        previous.value,
        previous.source.assignment,
        source.assignment,
      )
        ? previous.value
        : undefined,
  });

  public shown = computed<WorkerOrderDraft>(
    () => this.draft() ?? this.currentOrder() ?? { kind: this.kinds()[0] },
  );
  public shownKind = computed(() => this.shown().kind);
  public shownMode = computed<WorkerAssignmentMode | undefined>(() => {
    const kind = this.shownKind();
    return kind === 'Craft' ? undefined : kind;
  });

  public isRunningJob = computed(() =>
    workerOrderSameJob(this.shown(), this.currentOrder()),
  );

  public shownCount = computed(() => {
    const live = this.isRunningJob()
      ? this.assignment()?.remaining?.toString()
      : undefined;
    return this.shown().count ?? live ?? '';
  });

  public isPendingCraft = computed(
    () =>
      this.activeKind() === 'Craft' &&
      this.worker()?.status.kind !== 'Crafting',
  );

  public nodeOptions = computed<WorkerAssignmentNodeOption[]>(() => {
    const mode = this.shownMode();
    const content = this.content();
    return mode && content
      ? workerAssignmentNodeOptions(mode, content, this.level())
      : [];
  });

  public allMaterialOptions = computed<WorkerAssignmentMaterialOption[]>(() => {
    const mode = this.shownMode();
    return mode
      ? workerAssignmentMaterialOptions(mode, this.nodeOptions())
      : [];
  });

  public selectedMaterial = computed(() =>
    this.allMaterialOptions().find((o) => o.id === this.shown().itemId),
  );

  public materialOptions = computed(() => {
    const nodeName = this.shown().nodeName;
    const all = this.allMaterialOptions();
    return !this.selectedMaterial() && nodeName
      ? all.filter((o) => o.nodeNames.includes(nodeName))
      : all;
  });

  public locationOptions = computed(() => {
    const material = this.selectedMaterial();
    const all = this.nodeOptions();
    return material
      ? all.filter((o) => material.nodeNames.includes(o.nodeName))
      : all;
  });

  public recipeOptions = computed(() => {
    const content = this.content();
    return content && this.shownKind() === 'Craft'
      ? workerRecipeOptions(content, this.level())
      : [];
  });

  public selectedRecipe = computed(() =>
    this.recipeOptions().find((o) => o.recipeId === this.shown().recipeId),
  );

  public selectedNode = computed(() =>
    this.nodeOptions().find((o) => o.nodeName === this.shown().nodeName),
  );

  private choiceValid = computed(() => {
    const shown = this.shown();
    if (shown.kind === 'Craft') {
      const recipe = this.selectedRecipe();
      return !!recipe && !recipe.disabled;
    }

    const material = this.selectedMaterial();
    const node = this.selectedNode();
    return (
      !!material &&
      !!node &&
      !node.disabled &&
      material.nodeNames.includes(node.nodeName)
    );
  });

  public canConfirm = computed(() => {
    if (!this.choiceValid()) return false;
    const changed = !workerOrderMatchesAssignment(
      { ...this.shown(), count: this.shownCount() },
      this.assignment(),
    );
    return changed || this.worker()?.status.kind === 'AtDuchy';
  });

  public canCancel = computed(
    () =>
      this.shownKind() === this.activeKind() &&
      workerOrderCancellable(this.worker()),
  );

  public countTooltip = computed(() => {
    switch (this.shownKind()) {
      case 'Gather':
        return t('panelKingdomWorkersOrder.howManyToGather');
      case 'Combat':
        return t('panelKingdomWorkersOrder.howManyToFight');
      case 'Craft':
        return t('panelKingdomWorkersOrder.howManyTimesToCraft');
    }
  });

  private edit(patch: Partial<WorkerOrderDraft>): void {
    this.draft.set({ ...this.shown(), ...patch });
  }

  public selectKind(kind: WorkerAssignmentKind): void {
    if (kind === this.shownKind()) return;

    const count = this.draft()?.count;
    const current = this.currentOrder();
    if (kind === current?.kind) {
      this.draft.set(count === undefined ? undefined : { ...current, count });
      return;
    }

    this.draft.set({ kind, count });
  }

  public setMaterial(itemId?: ItemId): void {
    const material = this.allMaterialOptions().find((o) => o.id === itemId);
    const nodeName = this.shown().nodeName;
    if (!material || (nodeName && material.nodeNames.includes(nodeName))) {
      this.edit({ itemId });
      return;
    }

    this.edit({
      itemId,
      nodeName: workerAssignmentCheapestNode(
        this.nodeOptions(),
        material.nodeNames,
      ),
    });
  }

  public setLocation(nodeName?: string): void {
    this.edit({ nodeName });
  }

  public setRecipe(recipeId?: RecipeId): void {
    this.edit({ recipeId });
  }

  public setCount(count: string): void {
    this.edit({ count });
  }

  public reset(): void {
    this.draft.set(undefined);
  }

  public cancel(): void {
    workerRecall(this.workerId());
  }

  public confirm(): void {
    const { kind, nodeName, itemId, recipeId } = this.shown();
    const count = Number(this.shownCount());

    if (kind === 'Craft') {
      if (!recipeId) return;
      void workerAssignCraft(this.workerId(), recipeId, count).then(
        (assigned) => {
          if (!assigned) this.reset();
        },
      );
      return;
    }

    if (!nodeName || !itemId) return;
    if (!workerAssign(this.workerId(), nodeName, itemId, count)) this.reset();
  }

  public onFadeEnter(event: AnimationCallbackEvent): void {
    this.anim.fadeIn(event.target);
  }

  public onFadeLeave(event: AnimationCallbackEvent): void {
    this.anim
      .fadeOut(event.target)
      .then(() => event.animationComplete())
      .catch(() => event.animationComplete());
  }
}
