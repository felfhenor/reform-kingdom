import { t } from '@helpers/i18n/i18n';
import { TPipe } from '@pipes/t.pipe';
import { contentDescription, contentName } from '@helpers/i18n/i18n-content';
import { ContentNamePipe } from '@pipes/content-name.pipe';
import { formatNumber } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  LOCALE_ID,
  signal,
  viewChild,
} from '@angular/core';
import { FFBlankSlateComponent } from '@ff/components/blank-slate/blank-slate.component';
import { ButtonKingdomBackComponent } from '@components/button-kingdom-back/button-kingdom-back.component';
import { FFCardPageComponent } from '@ff/components/card-page/card-page.component';
import { SlotRarityOutlineComponent } from '@components/slot-rarity-outline/slot-rarity-outline.component';
import { SlotRequirementComponent } from '@components/slot-requirement/slot-requirement.component';
import { FFButtonComponent } from '@ff/components/button/button.component';
import { FFFocusRowDirective } from '@ff/focus/ff-focus-row.directive';
import { getEntry } from '@helpers/content/content';
import { notifySuccess } from '@helpers/engine/notify';
import { formatDuration } from '@helpers/engine/timer';
import {
  globalEffectDescription,
  globalEffectEffectsScaled,
} from '@helpers/hero/global-effect-state';
import {
  astralProjectorDuration,
  astralProjectorSpellToBeOverwritten,
  astralProjectorStrength,
  isAstralProjectorCastable,
} from '@helpers/kingdom/astral-projector';
import {
  astralProjectorCast,
  astralProjectorMaterialEntries,
  unlockedAstralProjectorEntries,
} from '@helpers/kingdom/astral-projector.ui';
import type {
  AstralProjectorContent,
  AstralProjectorId,
  AstralProjectorMaterialEntry,
  GlobalEffectContent,
  HasRarity,
  HasSprite,
} from '@interfaces';
import type { SwalComponent } from '@sweetalert2/ngx-sweetalert2';
import { SweetAlert2Module } from '@sweetalert2/ngx-sweetalert2';
import { FFAllowFocusDirective } from '@ff/focus/ff-allow-focus.directive';

type AstralProjectorRowViewModel = {
  content: AstralProjectorContent;
  effect: Partial<GlobalEffectContent> & HasSprite & HasRarity;
  description: string;
  materialEntries: AstralProjectorMaterialEntry[];
  castable: boolean;
  durationLabel: string;
};

@Component({
  selector: 'app-play-kingdom-astralprojector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FFAllowFocusDirective,
    TPipe,
    ContentNamePipe,
    FFButtonComponent,
    FFFocusRowDirective,
    SlotRequirementComponent,
    FFBlankSlateComponent,
    ButtonKingdomBackComponent,
    FFCardPageComponent,
    SweetAlert2Module,
    SlotRarityOutlineComponent,
  ],
  templateUrl: './play-kingdom-astralprojector.component.html',
})
export class PlayKingdomAstralProjectorComponent {
  private locale = inject(LOCALE_ID);

  private overwriteSwal = viewChild<SwalComponent>('overwriteSwal');

  private pendingCastId = signal<AstralProjectorId | undefined>(undefined);
  public overwriteTargetName = signal<string | undefined>(undefined);

  public rows = computed<AstralProjectorRowViewModel[]>(() =>
    unlockedAstralProjectorEntries().map((content) => {
      const effect = getEntry<GlobalEffectContent>(content.globalEffectId);
      return {
        content,
        effect: { rarity: content.rarity, sprite: '', ...(effect ?? {}) },
        description: effect
          ? globalEffectDescription({
              description: contentDescription(effect),
              effects: globalEffectEffectsScaled(
                effect.effects,
                astralProjectorStrength(),
              ),
            })
          : '',
        materialEntries: astralProjectorMaterialEntries(content),
        castable: isAstralProjectorCastable(content),
        durationLabel: formatDuration(astralProjectorDuration(content)),
      };
    }),
  );

  public onCastClick(
    content: AstralProjectorContent,
    skipConfirm = false,
  ): void {
    const overwritten = astralProjectorSpellToBeOverwritten(content.id);

    if (overwritten && !skipConfirm) {
      this.pendingCastId.set(content.id);
      this.overwriteTargetName.set(contentName(overwritten));
      this.overwriteSwal()?.fire();
      return;
    }

    astralProjectorCast(content.id);

    notifySuccess(
      t('playKingdomAstralprojector.youVeCast', {
        spell: content ? contentName(content) : '???',
      }),
    );
  }

  public confirmCast(): void {
    const id = this.pendingCastId();
    if (!id) return;

    const content = getEntry<AstralProjectorContent>(id);

    astralProjectorCast(id);
    this.pendingCastId.set(undefined);

    notifySuccess(
      t('playKingdomAstralprojector.youVeCast', {
        spell: content ? contentName(content) : '???',
      }),
    );
  }

  public materialTooltip(entry: AstralProjectorMaterialEntry): string {
    if (!entry.discovered)
      return t('playKingdomAstralprojector.undiscoveredMaterial');

    const owned = formatNumber(entry.owned, this.locale);
    const quantity = formatNumber(entry.quantity, this.locale);
    const name = entry.content ? contentName(entry.content) : '???';
    return `${name} (${owned}/${quantity})`;
  }
}
