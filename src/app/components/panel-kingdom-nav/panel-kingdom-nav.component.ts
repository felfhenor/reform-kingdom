import { FFButtonComponent } from '@ff/components/button/button.component';
import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import { formatNumber } from '@angular/common';
import type { AnimationCallbackEvent } from '@angular/core';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  LOCALE_ID,
} from '@angular/core';
import { FFAtlasImageComponent } from '@ff/components/atlas-image/atlas-image.component';
import { IconKingdomComponent } from '@components/icon-kingdom/icon-kingdom.component';
import { craftQueueTicksRemaining } from '@helpers/crafting/crafting';
import { craftQueueUnitsRemaining } from '@helpers/crafting/crafting.ui';
import { tradeskillBuilding } from '@helpers/crafting/tradeskill';
import { formatDuration } from '@helpers/engine/timer';
import {
  kingdomSubview,
  kingdomSubviewClear,
  kingdomSubviewShow,
  uiClockTick,
} from '@helpers/engine/ui';
import { armoryCap, armoryGet } from '@helpers/kingdom/armory';
import { armoryStatusDotClass } from '@helpers/kingdom/armory.ui';
import { kingdomNavSections } from '@helpers/kingdom/kingdom-nav.ui';
import { workersIdleStatusEntries } from '@helpers/worker/worker-progression.ui';
import type { KingdomNavEntry, KingdomNavGroup, Tradeskill } from '@interfaces';
import { TippyDirective } from '@ngneat/helipopper';
import { AnimationService } from '@services/animation.service';

@Component({
  selector: 'app-panel-kingdom-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFButtonComponent,
    TPipe,
    FFAtlasImageComponent,
    IconKingdomComponent,
    TippyDirective,
  ],
  templateUrl: './panel-kingdom-nav.component.html',
})
export class PanelKingdomNavComponent {
  private locale = inject(LOCALE_ID);
  private anim = inject(AnimationService);

  // Only icons unlocked while the rail is on screen animate, not the initial set.
  private hasRendered = false;

  public kingdomSubviewShow = kingdomSubviewShow;
  public kingdomSubviewClear = kingdomSubviewClear;

  public kingdomSubview = kingdomSubview;

  // Literal class names so Tailwind's scanner picks them up.
  public dividerClass: Record<KingdomNavGroup, string> = {
    reserves: 'divider-section-reserves',
    collections: 'divider-section-collections',
    workforce: 'divider-section-workforce',
    crafting: 'divider-section-crafting',
    actions: '',
  };

  // Ticks once a second so tradeskill queue tooltips never look frozen.
  public sections = computed(() => {
    uiClockTick();
    const idleWorkers = workersIdleStatusEntries().length;

    return kingdomNavSections().map((section) => ({
      group: section.group,
      items: section.entries.map((entry) => ({
        entry,
        isIdle: this.isIdle(entry, idleWorkers),
        statusDotClass: this.statusDotClass(entry),
        tooltip: this.tooltip(entry, idleWorkers),
      })),
    }));
  });

  constructor() {
    afterNextRender(() => (this.hasRendered = true));
  }

  public onEntryEnter(event: AnimationCallbackEvent): void {
    if (this.hasRendered) this.anim.fadeIn(event.target);
  }

  private isIdle(entry: KingdomNavEntry, idleWorkers: number): boolean {
    if (entry.subview === 'workers') return idleWorkers > 0;
    return (
      entry.kind === 'tradeskill' &&
      tradeskillBuilding(entry.tradeskill).queue.length === 0
    );
  }

  private statusDotClass(entry: KingdomNavEntry): string | undefined {
    return entry.subview === 'armory'
      ? armoryStatusDotClass(armoryGet().length, armoryCap())
      : undefined;
  }

  private tooltip(entry: KingdomNavEntry, idleWorkers: number): string {
    if (entry.kind === 'tradeskill')
      return this.tradeskillTooltip(entry.label, entry.tradeskill);
    if (entry.subview === 'workers' && idleWorkers > 0)
      return t('panelKingdomNav.idleWorkers', {
        label: entry.label,
        idle: formatNumber(idleWorkers, this.locale),
      });
    return entry.label;
  }

  private tradeskillTooltip(label: string, tradeskill: Tradeskill): string {
    const building = tradeskillBuilding(tradeskill);
    const level = formatNumber(building.level, this.locale);
    if (building.queue.length === 0)
      return t('panelKingdomNav.lvIdle', { label, level });

    const units = formatNumber(
      craftQueueUnitsRemaining(tradeskill),
      this.locale,
    );
    const remaining = formatDuration(craftQueueTicksRemaining(tradeskill));
    return t('panelKingdomNav.lvItemsCraftingRemaining', {
      label,
      level,
      units,
      remaining,
    });
  }
}
