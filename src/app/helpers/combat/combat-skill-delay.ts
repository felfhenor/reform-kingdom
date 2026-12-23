import { rngUuid } from '@helpers/rng';
import type {
  Combatant,
  CombatantDelayedSkill,
  CombatOrderPick,
  EquipmentSkill,
} from '@interfaces';

// Only manual picks keep their matches; a Combat Order's Matching* override is dropped.
export function combatantQueueDelayedSkill(
  combatant: Combatant,
  skill: EquipmentSkill,
  combatOrderPick?: CombatOrderPick,
  isManualPick = false,
): void {
  const targetMode = combatOrderPick?.targetMode;
  const keepsTargetMode =
    isManualPick ||
    (targetMode !== 'MatchingAllies' && targetMode !== 'MatchingEnemies');

  combatant.delayedSkills ??= [];
  combatant.delayedSkills.push({
    id: rngUuid(),
    skill,
    turnsRemaining: skill.delay,
    targetMode: keepsTargetMode ? targetMode : undefined,
    targetCharacterId: combatOrderPick?.targetCharacterId,
    matchingCombatantIds: isManualPick
      ? combatOrderPick?.matchingCombatants?.map((c) => c.id)
      : undefined,
  });
}

export function combatantAdvanceDelayedSkills(
  combatant: Combatant,
): CombatantDelayedSkill[] {
  const pending = combatant.delayedSkills ?? [];
  if (pending.length === 0) return [];

  pending.forEach((entry) => entry.turnsRemaining--);

  combatant.delayedSkills = pending.filter((entry) => entry.turnsRemaining > 0);
  return pending.filter((entry) => entry.turnsRemaining <= 0);
}

export function combatantSkillCharging(
  combatant: Combatant,
  skill: EquipmentSkill,
): boolean {
  return (combatant.delayedSkills ?? []).some(
    (entry) => entry.skill.id === skill.id,
  );
}

export function combatantClearDelayedSkills(combatant: Combatant): void {
  combatant.delayedSkills = [];
}
