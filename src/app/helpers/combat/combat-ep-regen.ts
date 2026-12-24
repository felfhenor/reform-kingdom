import {
  combatantIsDead,
  combatCombatantTakeEnergyDamage,
} from '@helpers/combat/combat-combatant-hp';
import { COMBAT_EP_REGEN_PER_SPIRIT } from '@helpers/config';
import type { Combatant } from '@interfaces';
import { clamp } from 'es-toolkit/compat';

export function combatantEpRegenAmount(combatant: Combatant): number {
  const regen = Math.floor(
    combatant.totalStats.Spirit * COMBAT_EP_REGEN_PER_SPIRIT,
  );
  const missing = Math.ceil(combatant.totalStats.Energy - combatant.ep);
  return clamp(regen, 0, Math.max(0, missing));
}

export function combatantRegenEp(combatant: Combatant): void {
  if (combatantIsDead(combatant)) return;

  const amount = combatantEpRegenAmount(combatant);
  if (amount > 0) combatCombatantTakeEnergyDamage(combatant, -amount);
}
