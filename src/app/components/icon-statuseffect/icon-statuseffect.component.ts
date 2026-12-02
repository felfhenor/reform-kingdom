import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { TooltipStatusEffectComponent } from '@components/tooltip-statuseffect/tooltip-statuseffect.component';
import { FFAtlasImageComponent, TippyDirective } from '@felfhenor/ui';
import type { StatusEffectPreview } from '@interfaces';

@Component({
  selector: 'app-icon-statuseffect',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    FFAtlasImageComponent,
    TippyDirective,
    TooltipStatusEffectComponent,
  ],
  templateUrl: './icon-statuseffect.component.html',
  styleUrl: './icon-statuseffect.component.scss',
})
export class IconStatusEffectComponent {
  public effect = input.required<StatusEffectPreview>();

  public isBuff = computed(() => this.effect().effectType === 'Buff');
}
