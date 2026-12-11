import { contentExists } from '@helpers/content/content';
import type { ChaosTable, GameStateChaos } from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

export function chaosTableInverse<T extends string>(
  table: ChaosTable<T>,
): ChaosTable<T> {
  return Object.fromEntries(
    (Object.entries(table) as [T, T][]).map(([from, to]) => [to, from]),
  ) as ChaosTable<T>;
}

// Dropping removed ids leaves a slot with no reward and a reward with no slot; pairing them keeps every id obtainable.
export function chaosTableRepair<T extends string>(
  table: ChaosTable<T>,
  exists: (id: T) => boolean,
): ChaosTable<T> {
  const entries = Object.entries(table) as [T, T][];
  const kept = entries.filter(([from, to]) => exists(from) && exists(to));
  const slots = sortBy(
    entries
      .filter(([from, to]) => exists(from) && !exists(to))
      .map(([from]) => from),
  );
  const rewards = sortBy(
    entries
      .filter(([from, to]) => !exists(from) && exists(to))
      .map(([, to]) => to),
  );
  const paired = slots
    .map((from, index) => [from, rewards[index]] as [T, T])
    .filter(([from, to]) => to !== undefined && from !== to);

  return Object.fromEntries([...kept, ...paired]) as ChaosTable<T>;
}

export function pruneInvalidChaos(chaos: GameStateChaos): GameStateChaos {
  return {
    ...chaos,
    collectibles: chaosTableRepair(chaos.collectibles, contentExists),
    monsters: chaosTableRepair(chaos.monsters, contentExists),
    items: chaosTableRepair(chaos.items, contentExists),
    equipment: chaosTableRepair(chaos.equipment, contentExists),
  };
}
