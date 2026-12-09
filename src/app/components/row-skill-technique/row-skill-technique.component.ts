import { DecimalPipe, formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
} from '@angular/core';
import { IconElementChargeComponent } from '@components/icon-element-charge/icon-element-charge.component';
import { IconSkillModifierSegmentComponent } from '@components/icon-skill-modifier-segment/icon-skill-modifier-segment.component';
import { TippyDirective } from '@felfhenor/ui';
import { elementalKindLabel } from '@helpers/combat/combat-element';
import { statusEffectSegment } from '@helpers/hero/skill-modifier.ui';
import { StatShorthand } from '@helpers/hero/stat-dimension';
import { t } from '@helpers/i18n/i18n';
import type { SkillTechniqueKind, SkillTechniquePreview } from '@interfaces';
import { EnumLabelPipe } from '@pipes/enum-label.pipe';
import { TPipe } from '@pipes/t.pipe';
import { TPluralPipe } from '@pipes/t-plural.pipe';

const kindClasses: Record<SkillTechniqueKind, string> = {
  Damage: 'text-error',
  Heal: 'text-success',
  Restore: 'text-success',
  Drain: 'text-warning',
  Shield: 'text-shield',
  Buff: 'text-info',
  Debuff: 'text-warning',
  Effect: '',
  Summon: 'text-info',
};

const energyKinds: SkillTechniqueKind[] = ['Restore', 'Drain'];

@Component({
  selector: 'app-row-skill-technique',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    EnumLabelPipe,
    TPipe,
    TPluralPipe,
    DecimalPipe,
    IconElementChargeComponent,
    IconSkillModifierSegmentComponent,
    TippyDirective,
  ],
  templateUrl: './row-skill-technique.component.html',
})
export class RowSkillTechniqueComponent {
  private locale = inject(LOCALE_ID);

  public technique = input.required<SkillTechniquePreview>();

  public statShorthand = StatShorthand;

  public kindClass = computed(() => kindClasses[this.technique().kind]);
  public kindLabel = computed(() => {
    const { elements, kind } = this.technique();
    return elementalKindLabel(kind, elements);
  });
  public amountUnit = computed(() =>
    energyKinds.includes(this.technique().kind)
      ? t('rowSkillTechnique.ep')
      : '',
  );
  public statusVerb = computed(() =>
    this.technique().kind === 'Buff'
      ? t('rowSkillTechnique.grants')
      : t('rowSkillTechnique.inflicts'),
  );
  public statusSegments = computed(() =>
    this.technique().statusEffects.map((effect) =>
      statusEffectSegment(effect, (value) => formatNumber(value, this.locale)),
    ),
  );
}
