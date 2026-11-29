import { StatDimension, StatShorthand } from '@helpers/hero/stat-dimension';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { IconDimensionComponent } from '@components/icon-dimension/icon-dimension.component';
import { StatOrder, type BaseStat, type StatBlock } from '@interfaces';
import { FFSignedNumberPipe } from '@ff/pipes/ff-signed-number.pipe';

@Component({
  selector: 'app-row-item-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconDimensionComponent, FFSignedNumberPipe],
  templateUrl: './row-item-stats.component.html',
  styleUrl: './row-item-stats.component.scss',
})
export class RowItemStatsComponent {
  public stats = input.required<StatBlock>();
  // Extra flat bonus (e.g. from infusions/affixes), merged into the base
  // value it modifies rather than shown as its own row.
  public bonusStats = input<StatBlock>();
  // When set, rows show a colored delta badge against this baseline (base+bonus
  // total) next to the raw value, e.g. the equip-picker's two-column comparison.
  public comparisonStats = input<StatBlock>();
  public maxDecimals = input(2);
  // 'column' (default) for tooltips/detail panels; 'row' for compact,
  // space-constrained lists (e.g. a picker row).
  public layout = input<'column' | 'row'>('column');
  // Off for a plain stat readout (e.g. a bestiary entry) where every value
  // is already known-positive and a leading "+" would just be noise.
  public showSign = input(true);
  // Off for very compact rows (e.g. an equipment card) where the icon alone
  // identifies the stat and the shorthand label would just add clutter.
  public showShorthand = input(true);

  public containerClasses = input<string[]>(['flex', 'gap-2']);

  public statDimension = StatDimension;

  public statShorthand = StatShorthand;
  private statKeys = StatOrder;

  public hasComparison = computed(() => !!this.comparisonStats());

  public baseRows = computed<BaseStat[]>(() =>
    this.statKeys.filter(
      (stat) =>
        this.baseValue(stat) !== 0 ||
        this.bonusValue(stat) !== 0 ||
        this.deltaValue(stat) !== 0,
    ),
  );

  public baseValue(stat: BaseStat): number {
    return this.stats()[stat];
  }

  public bonusValue(stat: BaseStat): number {
    return this.bonusStats()?.[stat] ?? 0;
  }

  public totalValue(stat: BaseStat): number {
    return this.baseValue(stat) + this.bonusValue(stat);
  }

  public deltaValue(stat: BaseStat): number {
    const comparison = this.comparisonStats();
    return comparison ? this.totalValue(stat) - comparison[stat] : 0;
  }

  public rowValue(stat: BaseStat): number {
    return this.totalValue(stat);
  }

  public isPositive(stat: BaseStat): boolean {
    return this.hasComparison()
      ? this.deltaValue(stat) > 0
      : this.bonusValue(stat) > 0;
  }

  public isNegative(stat: BaseStat): boolean {
    return this.hasComparison()
      ? this.deltaValue(stat) < 0
      : this.bonusValue(stat) < 0;
  }
}
