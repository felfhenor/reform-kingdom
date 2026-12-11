import { dropsForRun } from '@helpers/chaos/chaos-rows';
import { combatRollAmbush } from '@helpers/combat/combat-ambush';
import { combatCreateForEncounter } from '@helpers/combat/combat-create';
import { combatMessageLog } from '@helpers/combat/combat-log';
import { grantResolvedDrops } from '@helpers/combat/combat-rewards';
import { getEntry } from '@helpers/content/content';
import { encounterRandomState } from '@helpers/encounter/encounter-random';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { t } from '@helpers/i18n/i18n';
import { dropPityRollCompletionRewards } from '@helpers/item/drop-pity';
import { updateGamestate, worldPartyState } from '@helpers/state-game';
import { taskRecordEncounterClear } from '@helpers/task/task-progress';
import {
  worldNodeByName,
  worldNodeEncounterRandom,
} from '@helpers/world-node/world-nodes';
import type {
  Combat,
  EncounterRandomContent,
  EncounterRandomId,
  MonsterContent,
  ResolvedDrop,
  WorldNodeEntry,
} from '@interfaces';

export function encounterRandomStartFight(
  entry: WorldNodeEntry,
  fightIndex: number,
  heldXp: number[] = [],
): void {
  const content = worldNodeEncounterRandom(entry);
  if (!content) return;

  const nodeState = encounterRandomState(content.id);
  const fight = nodeState?.fights[fightIndex];
  if (!fight) return;

  const monsters = fight.monsters
    .map((monster) => getEntry<MonsterContent>(monster.monsterId))
    .filter((monster): monster is MonsterContent => !!monster);

  const combat: Combat = {
    ...combatCreateForEncounter(
      worldPartyState(),
      monsters,
      fight.level,
      entry.nodeName,
    ),
    encounterRandomId: content.id,
    fightIndex,
    heldXp,
    ambushedBy: combatRollAmbush(),
  };

  combatMessageLog(
    combat,
    t('encounterRandomCombat.encounteringMonsterGroup', {
      fightIndex: fightIndex + 1,
    }),
  );
  analyticsSendDesignEvent('Combat:Encounter:Random');

  updateGamestate((state) => {
    state.world.combat = combat;
    return state;
  });
}

function markEncounterRandomCompleted(
  encounterRandomId: EncounterRandomId,
): void {
  updateGamestate((state) => {
    const nodeState = state.world.exploreRandom[encounterRandomId];
    if (!nodeState) return state;

    nodeState.completedThisCycle = true;
    return state;
  });
}

// Fires once the last generated fight has been won - rolled fresh every cycle.
function grantEncounterRandomCompletionRewards(
  combat: Combat,
  monsterDrops: ResolvedDrop[],
): void {
  const content = combat.encounterRandomId
    ? getEntry<EncounterRandomContent>(combat.encounterRandomId)
    : undefined;
  if (!content) {
    grantResolvedDrops(combat, monsterDrops);
    return;
  }

  analyticsSendDesignEvent(
    `World:Event:Complete:${analyticsSafeSegment(content.name)}`,
  );

  // The fight's level is rolled once per generation and applied to every
  // guardian at `encounterRandomStartFight` time, so the first guardian's
  // level represents it - same convention as the static-encounter path.
  const level = combat.guardians[0]?.level ?? 1;
  const drops = dropPityRollCompletionRewards(
    combat.locationName,
    dropsForRun(content.completionRewards),
    level,
  );
  grantResolvedDrops(combat, [...monsterDrops, ...drops]);

  markEncounterRandomCompleted(content.id);
}

export function encounterRandomNextFightIndex(
  combat: Combat,
): number | undefined {
  if (!combat.encounterRandomId) return undefined;

  const nextFightIndex = (combat.fightIndex ?? 0) + 1;
  const nodeState = encounterRandomState(combat.encounterRandomId);
  return nodeState?.fights[nextFightIndex] ? nextFightIndex : undefined;
}

// Returns true if another generated fight was started - callers must not
// reset combat state in that case.
export function encounterRandomHandleVictory(
  combat: Combat,
  monsterDrops: ResolvedDrop[],
  heldXp: number[] = [],
): boolean {
  if (!combat.encounterRandomId) {
    grantResolvedDrops(combat, monsterDrops);
    return false;
  }

  const nextFightIndex = encounterRandomNextFightIndex(combat);
  if (nextFightIndex === undefined) {
    grantEncounterRandomCompletionRewards(combat, monsterDrops);
    taskRecordEncounterClear(combat.locationName);
    return false;
  }

  grantResolvedDrops(combat, monsterDrops);

  const entry = worldNodeByName(combat.locationName);
  if (!entry) return false;

  encounterRandomStartFight(entry, nextFightIndex, heldXp);
  return true;
}
