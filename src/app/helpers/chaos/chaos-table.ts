import { contentExists, getEntry } from '@helpers/content/content';
import type {
  ChaosGatherTable,
  ChaosTable,
  GameStateChaos,
  GatheringContent,
  GatheringId,
} from '@interfaces';
import { sortBy, sum } from 'es-toolkit/compat';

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

// Kept only if every row of its nodes still sits on exactly one of them; otherwise gathering falls back to content.
export function chaosGatherRepair(table: ChaosGatherTable): ChaosGatherTable {
  const ids = Object.keys(table) as GatheringId[];
  const gatherings = ids.map((id) => getEntry<GatheringContent>(id));
  const rows = Object.values(table).flatMap((list) => list ?? []);
  const keys = new Set(rows.map((row) => `${row.gatheringId}:${row.index}`));
  const valid =
    gatherings.every((gathering) => !!gathering) &&
    rows.every(
      (row) =>
        ids.includes(row.gatheringId) &&
        !!getEntry<GatheringContent>(row.gatheringId)?.gatherResults[row.index],
    ) &&
    keys.size === rows.length &&
    rows.length === sum(gatherings.map((g) => g?.gatherResults.length ?? 0));
  return valid ? table : {};
}

export function pruneInvalidChaos(chaos: GameStateChaos): GameStateChaos {
  return {
    collectibles: chaosTableRepair(chaos.collectibles, contentExists),
    monsters: chaosTableRepair(chaos.monsters, contentExists),
    items: chaosTableRepair(chaos.items, contentExists),
    equipment: chaosTableRepair(chaos.equipment, contentExists),
    gathering: chaosGatherRepair(chaos.gathering ?? {}),
  };
}
