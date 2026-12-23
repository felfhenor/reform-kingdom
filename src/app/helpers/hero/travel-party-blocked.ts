import { isGlobalEffectActive } from '@helpers/hero/global-effects';
import { t } from '@helpers/i18n/i18n';
import { worldCombatState } from '@helpers/state-game';
import type { GlobalEffectId } from '@interfaces';

// Being mid-travel is not a blocker, so the party can redirect without arriving first.
export function travelPartyBlockedReason(): string | undefined {
  if (worldCombatState()) return t('travel.inCombat');
  if (isGlobalEffectActive('Deaths Door' as GlobalEffectId))
    return t('travel.atDeathsDoor');
  if (isGlobalEffectActive('Healing' as GlobalEffectId))
    return t('travel.healing');
  return undefined;
}
