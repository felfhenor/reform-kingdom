import { FFButtonComponent } from '@ff/components/button/button.component';
import { EnumLabelPipe } from '@pipes/enum-label.pipe';
import { TPipe } from '@pipes/t.pipe';
import { contentShortName } from '@helpers/i18n/i18n-content';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { IconItemPreviewComponent } from '@components/icon-item-preview/icon-item-preview.component';
import { FFInputService } from '@ff/input/ff-input.service';
import {
  SKILL_TREE_COLUMN_GAP,
  SKILL_TREE_NODE_SIZE,
  SKILL_TREE_OATH_BORDER,
  SKILL_TREE_OATH_OPTION_GAP,
  SKILL_TREE_OATH_PADDING,
} from '@helpers/config';
import { skillTreeJobNodes } from '@helpers/hero/skill-tree-content';
import {
  skillTreeArrows,
  skillTreeLayout,
  skillTreeNodeArt,
} from '@helpers/hero/skill-tree-layout.ui';
import { skillTreeNodeKind } from '@helpers/hero/skill-tree-node';
import { skillTreeOathChoice } from '@helpers/hero/skill-tree.ui';
import type {
  JobContent,
  SkillTreeLayoutArrow,
  SkillTreeLayoutBox,
  SkillTreeNodeContent,
  SkillTreeNodeId,
  SkillTreeNodeRank,
  SkillTreeNodeState,
} from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';

@Component({
  selector: 'app-panel-heroes-skill-tree-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    EnumLabelPipe,
    TPipe,
    DecimalPipe,
    IconItemPreviewComponent,
    NgTemplateOutlet,
    TippyDirective,
  ],
  templateUrl: './panel-heroes-skill-tree-grid.component.html',
  styleUrl: './panel-heroes-skill-tree-grid.component.scss',
})
export class PanelHeroesSkillTreeGridComponent {
  private readonly ffInput = inject(FFInputService);

  public job = input.required<JobContent>();
  public heroLevel = input.required<number>();
  public states = input.required<Map<SkillTreeNodeId, SkillTreeNodeState>>();
  public ranks = input.required<Map<SkillTreeNodeId, SkillTreeNodeRank>>();
  public selectedId = input<SkillTreeNodeId>();
  public selected = output<SkillTreeNodeId>();
  public learnRequested = output<SkillTreeNodeId>();
  public unlearnRequested = output<SkillTreeNodeId>();

  private overlay = viewChild.required<ElementRef<HTMLElement>>('overlay');
  private boxElements = viewChildren('box', { read: ElementRef });

  public readonly nodeSize = SKILL_TREE_NODE_SIZE;
  public readonly columnGap = SKILL_TREE_COLUMN_GAP;
  public readonly oathPadding = SKILL_TREE_OATH_PADDING;
  public readonly oathBorder = SKILL_TREE_OATH_BORDER;
  public readonly oathOptionGap = SKILL_TREE_OATH_OPTION_GAP;
  public readonly arrowKinds = ['learned', 'pending', 'idle'];
  private boxes = signal(new Map<SkillTreeNodeId, SkillTreeLayoutBox>());

  public layout = computed(() => skillTreeLayout(this.job()));
  public arrows = computed(() =>
    skillTreeArrows(skillTreeJobNodes(this.job().id), this.boxes()),
  );

  // Rows past the hero's level are shaded from this grid row down.
  public lockedFromRow = computed(
    () =>
      this.layout().levels.find((level) => level.level > this.heroLevel())
        ?.gridRow,
  );

  constructor() {
    // Arrows join the rendered nodes, so they are re-measured whenever the tree redraws or resizes.
    afterRenderEffect({
      read: () => {
        this.boxElements();
        this.measure();
      },
    });
    const observer = new ResizeObserver(() => this.measure());
    afterNextRender(() => observer.observe(this.overlay().nativeElement));
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  private measure(): void {
    const overlay = this.overlay().nativeElement;
    const origin = overlay.getBoundingClientRect();
    // Rects come back in zoomed screen px (UI scale), but the svg draws in the overlay's own px.
    const zoom =
      overlay.offsetWidth > 0 ? origin.width / overlay.offsetWidth : 1;
    const boxes = new Map<SkillTreeNodeId, SkillTreeLayoutBox>();
    this.boxElements().forEach((ref) => {
      const element = ref.nativeElement as HTMLElement;
      const rect = element.getBoundingClientRect();
      boxes.set(element.dataset['boxId'] as SkillTreeNodeId, {
        x: Math.round((rect.left - origin.left) / zoom),
        y: Math.round((rect.top - origin.top) / zoom),
        width: Math.round(rect.width / zoom),
        height: Math.round(rect.height / zoom),
      });
    });
    this.boxes.set(boxes);
  }

  // Controller focus previews the node, so the detail panel's X/Y buttons act on what's focused.
  public onNodeFocus(id: SkillTreeNodeId): void {
    if (this.ffInput.mode() === 'gamepad') this.selected.emit(id);
  }

  public stateOf(id: SkillTreeNodeId): SkillTreeNodeState {
    return this.states().get(id) ?? 'locked';
  }

  public arrowState(arrow: SkillTreeLayoutArrow): string {
    const state = this.stateOf(arrow.toId);
    return state === 'learned' || state === 'pending' ? state : 'idle';
  }

  public art(node: SkillTreeNodeContent) {
    return skillTreeNodeArt(node, this.job());
  }

  public isSkill(node: SkillTreeNodeContent): boolean {
    return skillTreeNodeKind(node) === 'Skill';
  }

  public oathChoice(oath: SkillTreeNodeContent) {
    return skillTreeOathChoice(oath, this.states());
  }

  public name(node: SkillTreeNodeContent): string {
    return contentShortName(node);
  }
}
