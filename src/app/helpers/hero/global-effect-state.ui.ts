import { globalEffectEffectsDescription } from '@helpers/hero/global-effect-state';
import type { GlobalEffect } from '@interfaces';

export function globalEffectExtendedDescription(
  effect: Pick<GlobalEffect, 'effects' | 'extendedDescription' | 'showEffects'>,
): string | undefined {
  return effect.showEffects
    ? globalEffectEffectsDescription(effect.effects)
    : effect.extendedDescription;
}
