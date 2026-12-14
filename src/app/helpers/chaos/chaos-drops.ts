import { chaosMonsterHomeLevels } from '@helpers/chaos/chaos-monsters';
import {
  chaosLevelBand,
  chaosMinLevels,
  chaosShuffleBuckets,
} from '@helpers/chaos/chaos-shuffle';
import { chaosTableInverse } from '@helpers/chaos/chaos-table';
import { getEntriesByType, getEntry } from '@helpers/content/content';
import { isInfusionMaterial } from '@helpers/item/equipment-bonus';
import { currencyMaterialIds } from '@helpers/item/materials';
import { isPostFelNodeContent } from '@helpers/lore/post-fel';
import type {
  CaravanTraderContent,
  ChaosLeveledRow,
  ChaosTable,
  EncounterContent,
  EncounterRandomContent,
  EquipmentContent,
  EquipmentId,
  GameStateChaos,
  ItemContent,
  ItemId,
  MonsterContent,
  MonsterId,
  TownContent,
} from '@interfaces';
import { compact } from 'es-toolkit/compat';
import type { PRNG } from 'seedrandom';

function leveledRows(
  rows: ChaosLeveledRow[0][],
  level: number,
): ChaosLeveledRow[] {
  return rows.map((row) => [
    row,
    Math.max(level, 'minLevel' in row ? row.minLevel : 0),
  ]);
}

function encounterRows(): ChaosLeveledRow[] {
  return [
    ...getEntriesByType<EncounterContent>('encounter'),
    ...getEntriesByType<EncounterRandomContent>('encounterrandom'),
  ]
    .filter((encounter) => !isPostFelNodeContent(encounter))
    .flatMap((encounter) =>
      leveledRows(encounter.completionRewards, encounter.levelRange.min),
    );
}

// A shuffled monster carries its drops to where it now fights, so its rows take that place's level.
function monsterRows(monsters: ChaosTable<MonsterId>): ChaosLeveledRow[] {
  const levels = chaosMonsterHomeLevels();
  const origins = chaosTableInverse(monsters);
  return (Object.keys(levels) as MonsterId[]).flatMap((monsterId) => {
    const placedAt = origins[monsterId] ?? monsterId;
    const monster = getEntry<MonsterContent>(monsterId);
    return monster ? leveledRows(monster.drops, levels[placedAt] ?? 0) : [];
  });
}

function townRows(): ChaosLeveledRow[] {
  return getEntriesByType<TownContent>('town').flatMap(({ defense }) =>
    leveledRows(defense.rewards, defense.assaulter.level.min),
  );
}

function caravanRows(): ChaosLeveledRow[] {
  return getEntriesByType<CaravanTraderContent>('caravantrader').flatMap(
    (trader) =>
      leveledRows(
        [
          ...trader.trades.filter((trade) => trade.type === 'sell'),
          ...trader.tokenTrades,
        ],
        trader.level,
      ),
  );
}

function itemBucket(item: ItemContent, level: number): string {
  return `${isInfusionMaterial(item)}:${item.rarity}:${chaosLevelBand(level)}`;
}

function chaosItemTable(
  rows: ChaosLeveledRow[],
  rng: PRNG,
): ChaosTable<ItemId> {
  const currencies = currencyMaterialIds();
  const levels = chaosMinLevels(
    compact(
      rows.map(([row, level]) =>
        'itemId' in row && row.itemId
          ? ([row.itemId, level] as [ItemId, number])
          : undefined,
      ),
    ),
  );
  const ids = (Object.keys(levels) as ItemId[]).filter((id) => {
    const item = getEntry<ItemContent>(id);
    return (
      !!item &&
      !item.keyItem &&
      !item.unobtainable &&
      !item.postFel &&
      !currencies.has(id)
    );
  });

  return chaosShuffleBuckets(
    ids,
    (id) =>
      itemBucket(getEntry<ItemContent>(id) as ItemContent, levels[id] ?? 0),
    rng,
  );
}

// Gear bands on its own level requirement, so a slot hands out gear of the same strength.
function chaosEquipmentTable(
  rows: ChaosLeveledRow[],
  rng: PRNG,
): ChaosTable<EquipmentId> {
  const ids = compact(
    rows.map(([row]) => ('equipmentId' in row ? row.equipmentId : undefined)),
  ).filter((id) => {
    const equipment = getEntry<EquipmentContent>(id);
    return !!equipment && !equipment.unobtainable && !equipment.postFel;
  });

  return chaosShuffleBuckets(
    ids,
    (id) => {
      const equipment = getEntry<EquipmentContent>(id) as EquipmentContent;
      return `${equipment.type}:${equipment.rarity}:${chaosLevelBand(equipment.levelRequirement)}`;
    },
    rng,
  );
}

export function chaosDropTables(
  monsters: ChaosTable<MonsterId>,
  rng: PRNG,
): Pick<GameStateChaos, 'items' | 'equipment'> {
  const rows = [
    ...encounterRows(),
    ...monsterRows(monsters),
    ...townRows(),
    ...caravanRows(),
  ];

  return {
    items: chaosItemTable(rows, rng),
    equipment: chaosEquipmentTable(rows, rng),
  };
}
