import { fightMonstersForRun } from '@helpers/chaos/chaos-rows';
import { combatRollAmbush } from '@helpers/combat/combat-ambush';
import { combatCreateForEncounter } from '@helpers/combat/combat-create';
import { combatMessageLog } from '@helpers/combat/combat-log';
import { encounterFightMonsterIsGuaranteed } from '@helpers/combat/monster';
import { getEntry } from '@helpers/content/content';
import { t } from '@helpers/i18n/i18n';
import { rngNumberRange, rngSucceedsChance } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import { updateGamestate, worldPartyState } from '@helpers/state-game';
import type {
  Character,
  Combat,
  EncounterContent,
  EncounterId,
  MonsterContent,
} from '@interfaces';

// Shared by a real fight and an auto-win, so both build the same monsters at the same rolled level.
export function encounterCreateFightCombat(
  encounterId: EncounterId,
  fightIndex: number,
  locationName: string,
  party: Character[] = worldPartyState(),
  level?: number,
  mapName?: string,
): Combat | undefined {
  const encounter = getEntry<EncounterContent>(encounterId);
  if (!encounter) return undefined;

  const fight = encounter.fights[fightIndex];
  if (!fight) return undefined;

  const monsters = fightMonstersForRun(fight.monsters)
    // Guaranteed monsters skip the roll, so fixed fights draw no extra random numbers.
    .filter(
      (entry) =>
        encounterFightMonsterIsGuaranteed(entry) ||
        rngSucceedsChance(entry.chance ?? 100, rngRun('encounter')),
    )
    .map((entry) => getEntry<MonsterContent>(entry.monsterId))
    .filter((monster): monster is MonsterContent => !!monster);

  const encounterLevel =
    level ??
    rngNumberRange(
      encounter.levelRange.min,
      encounter.levelRange.max,
      rngRun('encounter'),
    );

  return {
    ...combatCreateForEncounter(
      party,
      monsters,
      encounterLevel,
      locationName,
      undefined,
      mapName,
    ),
    encounterId,
    fightIndex,
    encounterLevel,
  };
}

export function encounterStartFight(
  encounterId: EncounterId,
  fightIndex: number,
  locationName: string,
  heldXp: number[] = [],
  startDelayTicks = 0,
  level?: number,
): void {
  const created = encounterCreateFightCombat(
    encounterId,
    fightIndex,
    locationName,
    undefined,
    level,
  );
  if (!created) return;

  // Rolled per real fight only - auto-wins never fight.
  const combat: Combat = {
    ...created,
    heldXp,
    ambushedBy: combatRollAmbush(),
    startDelayTicks,
  };

  combatMessageLog(
    combat,
    t('encounter.encounteringMonsterGroup', { fightIndex: fightIndex + 1 }),
  );

  updateGamestate((state) => {
    state.world.combat = combat;
    return state;
  });
}
