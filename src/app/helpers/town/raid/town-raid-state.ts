import { chaosMonster } from '@helpers/chaos/chaos-ids';
import { getEntriesByType, getEntry } from '@helpers/content/content';
import { timerTicksElapsed } from '@helpers/engine/timer';
import { isMonsterRevealed } from '@helpers/lore/post-fel';
import { rngChoice } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import { worldTownsState } from '@helpers/state-game';
import { townGuardiansForCurrentReputation } from '@helpers/town/town-guardian';
import type {
  MonsterContent,
  MonsterId,
  TownContent,
  TownDefenseAssaulterConfig,
  TownId,
  TownNodeState,
  TownRaidCombatantRow,
  TownRaidTelegraph,
} from '@interfaces';

// Undefined = no raid currently pending for this town.
export function townRaidTelegraph(
  townId: TownId,
): TownRaidTelegraph | undefined {
  const state = worldTownsState()[townId];
  if (
    state?.raidTelegraphedAtTick === undefined ||
    state.raidEngageWindowExpiresAtTick === undefined
  ) {
    return undefined;
  }

  return {
    telegraphedAtTick: state.raidTelegraphedAtTick,
    engageWindowExpiresAtTick: state.raidEngageWindowExpiresAtTick,
    assaulterMonsterIds: state.raidTelegraphedAssaulterIds ?? [],
  };
}

export function isTownCraftDebuffActive(state: TownNodeState): boolean {
  return (
    state.craftSpeedDebuffExpiresAtTick !== undefined &&
    state.craftSpeedDebuffExpiresAtTick > timerTicksElapsed()
  );
}

// Pure content+state scan, no pathfinding - Decree's nearest-town resolution owns that concern.
export function telegraphedRaidTownIds(): TownId[] {
  return getEntriesByType<TownContent>('town')
    .filter((town) => townRaidTelegraph(town.id) !== undefined)
    .map((town) => town.id);
}

// numMonsters random picks from monsterIds (with replacement).
export function raidAssaulterMonsterIds(
  assaulter: TownDefenseAssaulterConfig,
): MonsterId[] {
  const monsterIds = assaulter.monsterIds.filter(isMonsterRevealed);
  if (monsterIds.length === 0) return [];

  return Array.from({ length: assaulter.numMonsters }, () =>
    chaosMonster(rngChoice(monsterIds, rngRun('raid'))),
  );
}

export function raidAssaulterPreview(
  town: TownContent,
): TownRaidCombatantRow[] {
  const monsterIds = townRaidTelegraph(town.id)?.assaulterMonsterIds ?? [];

  const counts = new Map<MonsterId, number>();
  monsterIds.forEach((monsterId) => {
    counts.set(monsterId, (counts.get(monsterId) ?? 0) + 1);
  });

  const level = town.defense.assaulter.level.max;
  return [...counts.entries()]
    .map(([monsterId, quantity]) => {
      const monster = getEntry<MonsterContent>(monsterId);
      return monster ? { monster, quantity, level } : undefined;
    })
    .filter((row): row is TownRaidCombatantRow => !!row);
}

export function raidDefenderPreview(town: TownContent): TownRaidCombatantRow[] {
  return townGuardiansForCurrentReputation(town)
    .map((entry) => {
      const monster = getEntry<MonsterContent>(entry.monsterId);
      return monster
        ? { monster, quantity: entry.quantity, level: town.level }
        : undefined;
    })
    .filter((row): row is TownRaidCombatantRow => !!row);
}
