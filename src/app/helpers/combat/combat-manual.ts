import { combatantIsDead } from '@helpers/combat/combat-combatant-hp';
import {
  combatantMessageToken,
  combatMessageLog,
} from '@helpers/combat/combat-log';
import {
  combatantSkills,
  combatAvailableSkillsForCombatant,
  combatGetPossibleCombatantTargetsForSkillTechnique,
} from '@helpers/combat/combat-targetting';
import { getEntry } from '@helpers/content/content';
import { autoModeIsEnabled } from '@helpers/decree/auto-mode-state';
import { skillOwnTechniques } from '@helpers/hero/skill-modifier';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { regionForMap } from '@helpers/lore/region-intro';
import { rngShuffle } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import {
  globalEffectSumsState,
  runStatsState,
  worldCurrentLocationState,
} from '@helpers/state-game';
import { worldNodeEncounter } from '@helpers/world-node/world-nodes';
import type {
  Combat,
  Combatant,
  CombatOrderPick,
  EncounterContent,
  EquipmentSkill,
  WorldNodeEntry,
} from '@interfaces';

export function regionIsSealed(mapName: string): boolean {
  const region = regionForMap(mapName);
  return !region || runStatsState().seals[region.id] !== undefined;
}

export function regionSealTime(mapName: string): number {
  const region = regionForMap(mapName);
  if (!region) return -1;

  return runStatsState().seals[region.id] ?? 0;
}

export function combatAutomationAllowedAt(mapName: string): boolean {
  return (
    !globalEffectSumsState().requireSealForDecreeAutomation ||
    regionIsSealed(mapName)
  );
}

export function combatAutomationAllowedAtNode(entry: WorldNodeEntry): boolean {
  return (
    combatAutomationAllowedAt(entry.mapName) &&
    !worldNodeEncounter(entry)?.manualCombat
  );
}

// Only Decree fights on a sealed map play themselves.
export function combatIsManual(): boolean {
  return (
    globalEffectSumsState().manualCombat &&
    !(
      autoModeIsEnabled() &&
      combatAutomationAllowedAt(worldCurrentLocationState().mapName)
    )
  );
}

// The simulation check comes first, so a simulated play-out never waits on orders.
export function combatIsManualFor(combat: Combat): boolean {
  if (combat.simulation) return combat.simulation.manual;
  return (
    !!getEntry<EncounterContent>(combat.encounterId ?? '')?.manualCombat ||
    combatIsManual()
  );
}

export function combatantTakesOrders(
  combat: Combat,
  combatant: Combatant,
): boolean {
  return (
    !combatant.summonerId &&
    combat.heroes.includes(combatant) &&
    combatIsManualFor(combat)
  );
}

// Ignores confusion and redirection, which are only rolled when the skill is cast.
export function combatManualSkillUsable(
  combat: Combat,
  hero: Combatant,
  skill: EquipmentSkill,
): boolean {
  return (
    combatAvailableSkillsForCombatant(combat, hero).includes(skill) &&
    skillOwnTechniques(skill).some(
      (tech) =>
        combatGetPossibleCombatantTargetsForSkillTechnique(
          combat,
          hero,
          skill,
          tech,
          false,
        ).length > 0,
    )
  );
}

// A hero with nothing usable, or a fleeing party, plays the turn out without asking.
export function combatManualNeedsOrders(
  combat: Combat,
  combatant: Combatant,
): boolean {
  return (
    !combat.manualFlee &&
    combatantTakesOrders(combat, combatant) &&
    combatantSkills(combatant).some((s) =>
      combatManualSkillUsable(combat, combatant, s),
    )
  );
}

export function combatManualAwaitingOrders(combat: Combat): boolean {
  return (
    !!combat.turnQueue?.[0]?.awaitingOrders &&
    !combat.manualAction &&
    !combat.manualFlee &&
    combatIsManualFor(combat)
  );
}

// Only a half-played round has turns left; a fight checked at round end never waits.
export function combatRevivePending(combat: Combat): boolean {
  const wiped = [combat.heroes, combat.guardians]
    .filter((side) => side.every((c) => combatantIsDead(c)))
    .flat();
  return (combat.turnQueue ?? []).some((turn) =>
    wiped.some(
      (c) => c.id === turn.combatantId && c.combatStats.reviveChance > 0,
    ),
  );
}

function combatantLosesTurn(
  combat: Combat,
  combatant: Combatant,
  skillName?: string,
): undefined {
  const params = {
    combatant: combatantMessageToken(combatant),
    name: skillName,
  };
  combatMessageLog(
    combat,
    skillName
      ? t('combatManual.losesTurnCouldntUse', params)
      : t('combatManual.losesTurnNoOrders', params),
  );
  return undefined;
}

// A fleeing party gets out once the round ends with a hero standing and enemies left.
export function combatManualEscaped(combat: Combat): boolean {
  return (
    !!combat.manualFlee &&
    combat.heroes.some((c) => !c.summonerId && c.hp > 0) &&
    combat.guardians.some((c) => c.hp > 0)
  );
}

// The chosen target leads the match list; the shuffled rest fills any extra targets at random.
export function combatManualPick(
  combat: Combat,
  combatant: Combatant,
  skills: EquipmentSkill[],
): CombatOrderPick | undefined {
  if (combat.manualFlee) return undefined;
  const action = combat.manualAction;
  if (!action) return combatantLosesTurn(combat, combatant);

  const skill = skills.find((s) => s.id === action.skillId);
  if (!skill) {
    const known = combatantSkills(combatant).find(
      (s) => s.id === action.skillId,
    );
    const name = known ? contentName(known) : t('combatManual.theirSkill');
    return combatantLosesTurn(combat, combatant, name);
  }

  const everyone = [...combat.heroes, ...combat.helpers, ...combat.guardians];
  const target = everyone.find((c) => c.id === action.targetId);
  const others = rngShuffle(
    everyone.filter((c) => c !== target),
    rngRun('combat'),
  );
  return {
    skill,
    targetMode: 'MatchingEnemies',
    matchingCombatants: target ? [target, ...others] : others,
  };
}
