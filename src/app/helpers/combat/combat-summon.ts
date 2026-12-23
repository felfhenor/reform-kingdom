import { combatantIsDead } from '@helpers/combat/combat-combatant-hp';
import {
  combatantApplyInitiativeBonus,
  combatantFromMonster,
} from '@helpers/combat/combat-create';
import { getEntry } from '@helpers/content/content';
import { rngChoice } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import type { Combat, Combatant, MonsterContent } from '@interfaces';

export function combatantHasLivingSummon(
  combat: Combat,
  combatant: Combatant,
): boolean {
  return [...combat.guardians, ...combat.helpers].some(
    (c) => c.summonerId === combatant.id && !combatantIsDead(c),
  );
}

export function combatSummonPick(monsterIds: string[]): string | undefined {
  return monsterIds.length === 0
    ? undefined
    : rngChoice(monsterIds, rngRun('combat'));
}

// Replaces any previous summon of this summoner; hero-side summons join the helpers.
export function combatSummonMonster(
  combat: Combat,
  summoner: Combatant,
  monsterId: string,
): Combatant | undefined {
  const monster = getEntry<MonsterContent>(monsterId);
  if (!monster) return undefined;

  const side = summoner.isEnemy ? 'guardians' : 'helpers';
  const kept = combat[side].filter((c) => c.summonerId !== summoner.id);
  const summon: Combatant = {
    ...combatantFromMonster(
      monster,
      summoner.level,
      combatSummonIndex(combat),
      summoner.isEnemy,
      combat.simulation?.mapName,
    ),
    summonerId: summoner.id,
  };
  if (summoner.isEnemy) combatantApplyInitiativeBonus(summon, combat.heroes);

  combat[side] = [...kept, summon];
  combat.summonCount = (combat.summonCount ?? 0) + 1;
  return summon;
}

// Starts past every original combatant's label on either side and never repeats.
function combatSummonIndex(combat: Combat): number {
  const originals = (list: Combatant[]) =>
    list.filter((c) => !c.summonerId).length;

  return (
    Math.max(originals(combat.guardians), originals(combat.helpers)) +
    (combat.summonCount ?? 0)
  );
}
