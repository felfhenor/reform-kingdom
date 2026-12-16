import { caravanEligibleTraders } from '@helpers/caravan/caravan-trader-goods';
import { chaosMinLevels } from '@helpers/chaos/chaos-shuffle';
import { getEntry } from '@helpers/content/content';
import { finalCollectibleId } from '@helpers/item/collectibles';
import { isPostFelNode } from '@helpers/world-node/world-node-post-fel';
import {
  worldNodeCaravan,
  worldNodeEncounter,
  worldNodeEncounterRandom,
  worldNodeLookup,
  worldNodeTown,
} from '@helpers/world-node/world-nodes';
import type {
  CaravanTokenTrade,
  ChaosSlots,
  CollectibleContent,
  CollectibleId,
  DroppedReward,
  WorldNodeEntry,
} from '@interfaces';
import { groupBy, uniq } from 'es-toolkit/compat';

function collectibleIdsOf(
  rows: Pick<CaravanTokenTrade, 'collectibleId'>[],
): CollectibleId[] {
  return rows.flatMap((row) => (row.collectibleId ? [row.collectibleId] : []));
}

function rewardCollectibleIds(rewards: DroppedReward[]): CollectibleId[] {
  return rewards.flatMap((reward) =>
    reward.kind === 'Collectible' ? [reward.collectibleId] : [],
  );
}

// The level a node's fights or trades start at; scenery and teleports have none.
export function chaosNodeLevel(entry: WorldNodeEntry): number | undefined {
  const encounter =
    worldNodeEncounter(entry) ?? worldNodeEncounterRandom(entry);
  if (encounter) return encounter.levelRange.min;

  const town = worldNodeTown(entry);
  if (town) return town.defense.assaulter.level.min;

  return worldNodeCaravan(entry)?.level.min;
}

// The same rows the run views remap: completion rewards, raid rewards and caravan sell and token trades.
function nodeSlotRows(entry: WorldNodeEntry): [CollectibleId, number][] {
  const level = chaosNodeLevel(entry) ?? 0;
  const encounter =
    worldNodeEncounter(entry) ?? worldNodeEncounterRandom(entry);
  const town = worldNodeTown(entry);
  const caravan = worldNodeCaravan(entry);
  const traders = caravan ? caravanEligibleTraders(caravan) : [];

  return [
    ...rewardCollectibleIds(encounter?.completionRewards ?? []).map(
      (id): [CollectibleId, number] => [id, level],
    ),
    ...rewardCollectibleIds(town?.defense.rewards ?? []).map(
      (id): [CollectibleId, number] => [id, level],
    ),
    ...traders.flatMap((trader) =>
      collectibleIdsOf([
        ...trader.trades.filter((trade) => trade.type === 'sell'),
        ...trader.tokenTrades,
      ]).map((id): [CollectibleId, number] => [id, trader.level]),
    ),
  ];
}

// Every collectible the key shuffle may move on one side of Fel, with the nodes that hand it out. Fel's prize stays put.
export function chaosCollectibleSlots(postFel: boolean): ChaosSlots {
  const finalId = finalCollectibleId();
  const rows = Object.values(worldNodeLookup().byName)
    .filter((entry) => isPostFelNode(entry) === postFel)
    .flatMap((entry) =>
      nodeSlotRows(entry)
        .filter(
          ([id]) =>
            id !== finalId &&
            !!getEntry<CollectibleContent>(id)?.postFel === postFel,
        )
        .map(([id, level]) => ({ id, level, nodeName: entry.nodeName })),
    );
  const levels = chaosMinLevels(rows.map(({ id, level }) => [id, level]));

  return Object.fromEntries(
    Object.entries(groupBy(rows, 'id')).map(([id, idRows]) => [
      id,
      {
        nodeNames: uniq(idRows.map(({ nodeName }) => nodeName)),
        level: levels[id as CollectibleId] ?? 0,
      },
    ]),
  );
}
