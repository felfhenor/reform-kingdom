import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type Signal,
} from '@angular/core';
import { IconDimensionComponent } from '@components/icon-dimension/icon-dimension.component';
import { RowElementChargesComponent } from '@components/row-element-charges/row-element-charges.component';
import {
  FFAllowFocusDirective,
  ffInjectTweenedNumber,
  FFSignedNumberPipe,
  TippyDirective,
} from '@felfhenor/ui';
import { combatStatsForCharacter } from '@helpers/combat/combat-stats';
import {
  CombatStatDimension,
  ElementBoonDimension,
  ElementResistanceDimension,
  MonsterTypeDimension,
  StatDimension,
  statDisplayValue,
  StatInformation,
  StatShorthand,
  StatusEffectTagDimension,
} from '@helpers/hero/stat-dimension';
import {
  characterMonsterTypeDamageTotals,
  characterTagResistances,
} from '@helpers/item/equipment';
import {
  characterElementalBoons,
  characterElementalResistances,
  equipmentGearElements,
} from '@helpers/item/equipment-element';
import {
  type BaseStat,
  type Character,
  type CombatStat,
  type GameElement,
  type MonsterType,
  type ResistanceElement,
  type StatDisplayDimension,
  StatOrder,
  type StatusEffectTag,
} from '@interfaces';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-panel-hero-equipment-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFAllowFocusDirective,
    TPipe,
    DecimalPipe,
    FFSignedNumberPipe,
    TippyDirective,
    IconDimensionComponent,
    RowElementChargesComponent,
  ],
  host: {
    class: 'flex flex-col min-h-0 pb-8',
  },
  templateUrl: './panel-hero-equipment-stats.component.html',
})
export class PanelHeroEquipmentStatsComponent {
  public character = input.required<Character>();

  public statKeys = StatOrder;
  public statShorthand = StatShorthand;
  public statInformation = StatInformation;
  public statDimension = StatDimension;
  public resistanceDimension = StatusEffectTagDimension;
  public combatStatDimension = CombatStatDimension;
  public elementalResistanceDimension = ElementResistanceDimension;
  public elementalBoonDimension = ElementBoonDimension;
  public monsterTypeDimension = MonsterTypeDimension;

  // Fixed key sets, so each stat's tween is created once here rather than per
  // @for row - ffInjectTweenedNumber needs a stable injection context to attach to.
  private tweenedStats = Object.fromEntries(
    StatOrder.map((stat) => [
      stat,
      ffInjectTweenedNumber(() => this.character().stats[stat]),
    ]),
  ) as Record<BaseStat, Signal<number>>;

  private tweenedCombatStats = Object.fromEntries(
    CombatStatDimension.order.map((stat) => [
      stat,
      ffInjectTweenedNumber(() => this.combatStats()[stat] ?? 0),
    ]),
  ) as Record<CombatStat, Signal<number>>;

  private tweenedResistances = Object.fromEntries(
    StatusEffectTagDimension.order.map((stat) => [
      stat,
      ffInjectTweenedNumber(() => this.resistances()[stat] ?? 0),
    ]),
  ) as Record<StatusEffectTag, Signal<number>>;

  private tweenedElementalResistances = Object.fromEntries(
    ElementResistanceDimension.order.map((element) => [
      element,
      ffInjectTweenedNumber(() => this.elementalResistances()[element]),
    ]),
  ) as Record<ResistanceElement, Signal<number>>;

  private tweenedElementalBoons = Object.fromEntries(
    ElementBoonDimension.order.map((element) => [
      element,
      ffInjectTweenedNumber(() => this.elementalBoons()[element]),
    ]),
  ) as Record<GameElement, Signal<number>>;

  private tweenedMonsterTypeDamage = Object.fromEntries(
    MonsterTypeDimension.order.map((type) => [
      type,
      ffInjectTweenedNumber(() => this.monsterTypeDamage()[type]),
    ]),
  ) as Record<MonsterType, Signal<number>>;

  // Gear + teachings + skill tree (+ job abilities for combat stats) - the temporary Astral Projector
  // buff is combat-time only and intentionally not reflected here.
  public resistances = computed(() =>
    characterTagResistances(this.character()),
  );

  public combatStats = computed(() =>
    combatStatsForCharacter(this.character()),
  );

  public elementalResistances = computed(() =>
    characterElementalResistances(this.character()),
  );

  public elementalBoons = computed(() =>
    characterElementalBoons(this.character()),
  );

  public monsterTypeDamage = computed(() =>
    characterMonsterTypeDamageTotals(this.character()),
  );

  public monsterTypeDamageRows = computed(() =>
    this.nonzeroRows(this.monsterTypeDimension, this.monsterTypeDamage()),
  );

  public gearElements = computed(() =>
    equipmentGearElements(this.character().equipment),
  );

  public gearElementBlock = computed(() =>
    this.gearElements().reduce(
      (prev, cur) => {
        prev[cur] = 1;
        return prev;
      },
      {} as Record<GameElement, number>,
    ),
  );

  public elementalResistanceRows = computed(() =>
    this.nonzeroRows(
      this.elementalResistanceDimension,
      this.elementalResistances(),
    ),
  );

  public elementalBoonRows = computed(() =>
    this.nonzeroRows(this.elementalBoonDimension, this.elementalBoons()),
  );

  public hasElementalSection = computed(
    () =>
      this.elementalResistanceRows().length > 0 ||
      this.elementalBoonRows().length > 0 ||
      this.gearElements().length > 0,
  );

  public resistanceRows = computed(() =>
    this.nonzeroRows(this.resistanceDimension, this.resistances()),
  );

  public combatStatRows = computed(() =>
    this.nonzeroRows(this.combatStatDimension, this.combatStats()),
  );

  public tweenedStatValue(stat: BaseStat): number {
    return this.tweenedStats[stat]();
  }

  public tweenedCombatStatValue(stat: CombatStat): number {
    return statDisplayValue(
      CombatStatDimension,
      stat,
      this.tweenedCombatStats[stat](),
    );
  }

  public tweenedResistanceValue(stat: StatusEffectTag): number {
    return this.tweenedResistances[stat]();
  }

  public tweenedElementalResistanceValue(element: ResistanceElement): number {
    return this.tweenedElementalResistances[element]();
  }

  public tweenedElementalBoonValue(element: GameElement): number {
    return this.tweenedElementalBoons[element]();
  }

  public tweenedMonsterTypeDamageValue(type: MonsterType): number {
    return this.tweenedMonsterTypeDamage[type]();
  }

  public suffix(dimension: StatDisplayDimension, key: string): string {
    return (dimension.isPercent?.[key] ?? true) ? '%' : '';
  }

  private nonzeroRows<K extends string>(
    dimension: StatDisplayDimension<K>,
    values: Record<K, number>,
  ): K[] {
    return dimension.order.filter((key) => (values[key] ?? 0) !== 0);
  }
}
