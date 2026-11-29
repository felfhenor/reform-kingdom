import { TPipe } from '@pipes/t.pipe';
import { enumLabel, t } from '@helpers/i18n/i18n';
import { sortBy } from 'es-toolkit/compat';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { DecimalPipe, formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
} from '@angular/core';
import { FFAtlasAnimationComponent } from '@ff/components/atlas-animation/atlas-animation.component';
import { FFSlotIconBlankComponent } from '@ff/components/slot-icon-blank/slot-icon-blank.component';
import {
  bestiaryEntryLevels,
  bestiarySourceNodeNamesAtLevel,
  bestiaryXpLabel,
} from '@helpers/kingdom/bestiary.ui';
import type { BestiaryEntry } from '@interfaces';
import { FFIconUnknownComponent } from '@ff/components/icon-unknown/icon-unknown.component';

@Component({
  selector: 'app-detail-monster-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFIconUnknownComponent,
    TPipe,
    ContentNamePipe,
    FFAtlasAnimationComponent,
    DecimalPipe,
    FFSlotIconBlankComponent,
  ],
  templateUrl: './detail-monster-summary.component.html',
})
export class DetailMonsterSummaryComponent {
  private locale = inject(LOCALE_ID);

  public entry = input.required<BestiaryEntry>();
  // Narrows "Found in" to that level and adds its XP; without it, every spawn location.
  public level = input<number>();
  // Off where the player is already looking at the location, e.g. a node's monster list.
  public showLocations = input(true);

  // Monsters outside any encounter (summons, guardians) have no range, so fall back to the given level.
  public levelLabel = computed(() => {
    const levels = bestiaryEntryLevels(this.entry());
    const level = this.level();
    if (levels.length > 0) {
      return t('detailMonsterSummary.lvRange', {
        min: this.format(levels[0]),
        max: this.format(levels.at(-1)!),
      });
    }
    return level === undefined
      ? ''
      : t('detailMonsterSummary.lv', { level: this.format(level) });
  });

  public typesLabel = computed(() =>
    sortBy(this.entry().monster.types)
      .map((type) => enumLabel('monsterType', type))
      .join('/'),
  );

  public foundIn = computed(() =>
    bestiarySourceNodeNamesAtLevel(this.entry(), this.level()),
  );

  public xpLabel = computed(() => {
    const level = this.level();
    return level === undefined
      ? undefined
      : bestiaryXpLabel(this.entry().monster, level);
  });

  private format = (value: number) => formatNumber(value, this.locale);
}
