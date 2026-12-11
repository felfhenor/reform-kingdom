import {
  chaosCollectible,
  chaosEquipment,
  chaosIsActive,
  chaosItem,
  chaosMonster,
} from '@helpers/chaos/chaos-ids';
import { chaosState } from '@helpers/state-game';
import type {
  CaravanTokenTrade,
  CaravanTrade,
  DroppedReward,
  EncounterFight,
  EncounterFightMonster,
  EncounterRandomPoolMonster,
  GameStateChaos,
} from '@interfaces';
import { isDraft } from 'immer';

const runRows = new WeakMap<GameStateChaos, WeakMap<object, object[]>>();

// Unchanged rows keep their reference, and an untouched list comes back as the content array itself.
function rowsForRun<T extends object>(
  rows: T[],
  rowForRun: (row: T) => T,
): T[] {
  if (!chaosIsActive()) return rows;

  const chaos = chaosState();
  // A draft is a fresh proxy per update, so caching on it only churns.
  if (isDraft(chaos)) return mappedRows(rows, rowForRun);

  const cache = runRows.get(chaos) ?? new WeakMap<object, object[]>();
  runRows.set(chaos, cache);
  const cached = cache.get(rows);
  if (cached) return cached as T[];

  const result = mappedRows(rows, rowForRun);
  cache.set(rows, result);
  return result;
}

function mappedRows<T extends object>(
  rows: T[],
  rowForRun: (row: T) => T,
): T[] {
  const mapped = rows.map(rowForRun);
  return mapped.every((row, index) => row === rows[index]) ? rows : mapped;
}

function withValue<T extends object, K extends keyof T>(
  row: T,
  key: K,
  value: T[K],
): T {
  return row[key] === value ? row : { ...row, [key]: value };
}

function droppedRewardForRun(reward: DroppedReward): DroppedReward {
  switch (reward.kind) {
    case 'Collectible':
      return withValue(
        reward,
        'collectibleId',
        chaosCollectible(reward.collectibleId),
      );
    case 'Item':
      return withValue(reward, 'itemId', chaosItem(reward.itemId));
    case 'Equipment':
      return withValue(
        reward,
        'equipmentId',
        chaosEquipment(reward.equipmentId),
      );
    default:
      return reward;
  }
}

function tradeGoodsForRun<
  T extends Pick<CaravanTokenTrade, 'collectibleId' | 'itemId' | 'equipmentId'>,
>(trade: T): T {
  if (trade.collectibleId) {
    return withValue(
      trade,
      'collectibleId',
      chaosCollectible(trade.collectibleId),
    );
  }
  if (trade.itemId) return withValue(trade, 'itemId', chaosItem(trade.itemId));
  if (trade.equipmentId) {
    return withValue(trade, 'equipmentId', chaosEquipment(trade.equipmentId));
  }
  return trade;
}

export function dropsForRun(rewards: DroppedReward[]): DroppedReward[] {
  return rowsForRun(rewards, droppedRewardForRun);
}

export function fightMonstersForRun(
  monsters: EncounterFightMonster[],
): EncounterFightMonster[] {
  return rowsForRun(monsters, (entry) =>
    withValue(entry, 'monsterId', chaosMonster(entry.monsterId)),
  );
}

export function fightsForRun(fights: EncounterFight[]): EncounterFight[] {
  return rowsForRun(fights, (fight) =>
    withValue(fight, 'monsters', fightMonstersForRun(fight.monsters)),
  );
}

export function creaturePoolForRun(
  pool: EncounterRandomPoolMonster[],
): EncounterRandomPoolMonster[] {
  return rowsForRun(pool, (entry) =>
    withValue(entry, 'monsterId', chaosMonster(entry.monsterId)),
  );
}

// Buy rows are what the party hands over, so only what the party receives moves.
export function caravanTradesForRun(trades: CaravanTrade[]): CaravanTrade[] {
  return rowsForRun(trades, (trade) =>
    trade.type === 'sell' ? tradeGoodsForRun(trade) : trade,
  );
}

export function caravanTokenTradesForRun(
  trades: CaravanTokenTrade[],
): CaravanTokenTrade[] {
  return rowsForRun(trades, tradeGoodsForRun);
}
