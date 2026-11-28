import { StatShorthand } from '@helpers/hero/stat-dimension';
import { EnumLabelPipe } from '@pipes/enum-label.pipe';
import { TPipe } from '@pipes/t.pipe';
import { TPluralPipe } from '@pipes/t-plural.pipe';
import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { IconElementChargeComponent } from '@components/icon-element-charge/icon-element-charge.component';
import { elementalKindLabel } from '@helpers/combat/combat-element';
import { t } from '@helpers/i18n/i18n';
import { TippyDirective } from '@ngneat/helipopper';
import type { SkillTechniqueKind, SkillTechniquePreview } from '@interfaces';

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
    TippyDirective,
  ],
  templateUrl: './row-skill-technique.component.html',
})
export class RowSkillTechniqueComponent {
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
}
