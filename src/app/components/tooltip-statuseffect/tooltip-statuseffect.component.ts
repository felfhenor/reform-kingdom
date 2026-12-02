import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { IconDimensionComponent } from '@components/icon-dimension/icon-dimension.component';
import { FFAtlasImageComponent, FFIconComponent } from '@felfhenor/ui';
import { elementalKindLabel } from '@helpers/combat/combat-element';
import {
  StatDimension,
  StatusEffectTagDimension,
} from '@helpers/hero/stat-dimension';
import type { StatusEffectPreview } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';
import { TPluralPipe } from '@pipes/t-plural.pipe';

@Component({
  selector: 'app-tooltip-statuseffect',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TPipe,
    TPluralPipe,
    DecimalPipe,
    FFAtlasImageComponent,
    FFIconComponent,
    IconDimensionComponent,
  ],
  templateUrl: './tooltip-statuseffect.component.html',
})
export class TooltipStatusEffectComponent {
  public effect = input.required<StatusEffectPreview>();

  public tagDimension = StatusEffectTagDimension;
  public statDimension = StatDimension;
  public tagLabels = StatusEffectTagDimension.label;

  public isBuff = computed(() => this.effect().effectType === 'Buff');
  public typeLabel = computed(() => {
    const { elements, effectType } = this.effect();
    return elementalKindLabel(effectType, elements);
  });
}
