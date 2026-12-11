import { chaosTableInverse } from '@helpers/chaos/chaos-table';
import { chaosState } from '@helpers/state-game';
import type {
  ChaosTable,
  CollectibleId,
  EquipmentId,
  ItemId,
  MonsterId,
} from '@interfaces';
import { isDraft } from 'immer';

const inverses = new WeakMap<object, object>();

function inverseOf<T extends string>(table: ChaosTable<T>): ChaosTable<T> {
  if (isDraft(table)) return chaosTableInverse(table);

  const cached = inverses.get(table) as ChaosTable<T> | undefined;
  if (cached) return cached;

  const inverse = chaosTableInverse(table);
  inverses.set(table, inverse);
  return inverse;
}

// Off for runs without the chaos edict, whose tables are all empty.
export function chaosIsActive(): boolean {
  return Object.values(chaosState()).some(
    (table) => Object.keys(table).length > 0,
  );
}

export function chaosCollectible(id: CollectibleId): CollectibleId {
  return chaosState().collectibles[id] ?? id;
}

export function chaosMonster(id: MonsterId): MonsterId {
  return chaosState().monsters[id] ?? id;
}

export function chaosItem(id: ItemId): ItemId {
  return chaosState().items[id] ?? id;
}

export function chaosEquipment(id: EquipmentId): EquipmentId {
  return chaosState().equipment[id] ?? id;
}

export function chaosMonsterOrigin(id: MonsterId): MonsterId {
  return inverseOf(chaosState().monsters)[id] ?? id;
}

export function chaosCollectibleOrigin(id: CollectibleId): CollectibleId {
  return inverseOf(chaosState().collectibles)[id] ?? id;
}

export function chaosItemOrigin(id: ItemId): ItemId {
  return inverseOf(chaosState().items)[id] ?? id;
}

export function chaosEquipmentOrigin(id: EquipmentId): EquipmentId {
  return inverseOf(chaosState().equipment)[id] ?? id;
}
