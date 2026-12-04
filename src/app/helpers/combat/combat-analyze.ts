import { techniqueHasAttribute } from '@helpers/combat/combat-damage-amount';
import {
  combatantMessageToken,
  combatMessageLog,
} from '@helpers/combat/combat-log';
import { happeningAtSlot } from '@helpers/happening/happening-slot';
import { t } from '@helpers/i18n/i18n';
import { monsterRecordAnalyze } from '@helpers/kingdom/bestiary';
import type {
  Combat,
  Combatant,
  EquipmentSkillContentTechnique,
  MonsterId,
} from '@interfaces';

// Monsters cast analyzing skills too, so only a hero-side caster scanning an enemy monster counts.
export function combatAnalyzeTarget(
  combat: Combat,
  caster: Combatant,
  target: Combatant,
  technique: EquipmentSkillContentTechnique,
): void {
  if (!techniqueHasAttribute(technique, 'Analyzes')) return;
  if (combat.simulation) return;
  if (caster.isEnemy || !target.isEnemy || !target.monsterId) return;

  const monsterId = target.monsterId as MonsterId;
  const foundAt = happeningAtSlot(combat.locationName)
    ? undefined
    : combat.locationName;
  if (!monsterRecordAnalyze(monsterId, target.level, foundAt)) {
    return;
  }

  combatMessageLog(
    combat,
    t('combatAnalyze.learnedTheStrengthsAnd', {
      caster: combatantMessageToken(caster),
      target: combatantMessageToken(target),
    }),
  );
}
