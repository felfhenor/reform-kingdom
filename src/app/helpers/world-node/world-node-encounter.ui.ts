import { fightsForRun } from '@helpers/chaos/chaos-rows';
import {
  encounterFightMonsterIsGuaranteed,
  monstersFromFights,
} from '@helpers/combat/monster';
import { encounterRandomState } from '@helpers/encounter/encounter-random';
import { travelPartyBlockedReason } from '@helpers/hero/travel-party-blocked';
import { t } from '@helpers/i18n/i18n';
import { worldCombatState } from '@helpers/state-game';
import {
  worldNodeEncounterCount,
  worldNodeExploreRandomFights,
  worldNodeExploreRandomIsAvailable,
} from '@helpers/world-node/world-node-encounter';
import {
  worldNodeEncounter,
  worldNodeEncounterRandom,
} from '@helpers/world-node/world-nodes';
import type {
  MonsterContent,
  WorldNodeEncounterProgress,
  WorldNodeEntry,
} from '@interfaces';
import { clamp, sumBy } from 'es-toolkit/compat';

export function worldNodeMonsterCount(
  entry: WorldNodeEntry,
): number | undefined {
  const encounter = worldNodeEncounter(entry);
  if (encounter)
    return sumBy(
      encounter.fights,
      (fight) =>
        fight.monsters.filter(encounterFightMonsterIsGuaranteed).length,
    );

  const fights = worldNodeExploreRandomFights(entry);
  return fights ? sumBy(fights, (fight) => fight.monsters.length) : undefined;
}

// `combat.fightIndex` is 0-based (the fight in progress) and doubles as the fights-cleared count.
export function worldNodeEncounterProgress(
  entry: WorldNodeEntry,
): WorldNodeEncounterProgress | undefined {
  const combat = worldCombatState();
  if (!combat || combat.locationName !== entry.nodeName) return undefined;

  const total = worldNodeEncounterCount(entry);
  if (!total || total <= 0) return undefined;

  const fightIndex = combat.fightIndex ?? 0;
  return {
    current: fightIndex + 1,
    total,
    fraction: clamp(fightIndex / total, 0, 1),
  };
}

// Whether an ExploreRandomNode has been cleared for its current cycle - drives the map's beaten/not-beaten badge.
export function worldNodeExploreRandomIsCompleted(
  entry: WorldNodeEntry,
): boolean {
  const content = worldNodeEncounterRandom(entry);
  if (!content) return false;

  return !!encounterRandomState(content.id)?.completedThisCycle;
}

export function worldNodeReExploreBlockedReason(
  entry: WorldNodeEntry,
): string | undefined {
  return worldNodeEncounterRandom(entry) &&
    !worldNodeExploreRandomIsAvailable(entry)
    ? t('panelMapNodeActionsExplore.noMonstersRemain')
    : travelPartyBlockedReason();
}

export function worldNodeMonsters(entry: WorldNodeEntry): MonsterContent[] {
  const encounter = worldNodeEncounter(entry);
  const fights = encounter
    ? fightsForRun(encounter.fights)
    : worldNodeExploreRandomFights(entry);

  return fights ? monstersFromFights(fights) : [];
}
