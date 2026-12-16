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
import {
  isPostFelHappeningEncounter,
  isPostFelNodeContent,
} from '@helpers/lore/post-fel';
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

function encounterRows(postFel: boolean): ChaosLeveledRow[] {
  return [
    ...getEntriesByType<EncounterContent>('encounter'),
    ...getEntriesByType<EncounterRandomContent>('encounterrandom'),
  ]
    .filter(
      (encounter) =>
        (isPostFelNodeContent(encounter) ||
          isPostFelHappeningEncounter(encounter)) === postFel,
    )
    .flatMap((encounter) =>
      leveledRows(encounter.completionRewards, encounter.levelRange.min),
    );
}

// A shuffled monster carries its drops to where it now fights, so its rows take that place's level.
function monsterRows(
  monsters: ChaosTable<MonsterId>,
  postFel: boolean,
): ChaosLeveledRow[] {
  const levels = chaosMonsterHomeLevels();
  const origins = chaosTableInverse(monsters);
  return (Object.keys(levels) as MonsterId[]).flatMap((monsterId) => {
    const placedAt = origins[monsterId] ?? monsterId;
    const monster = getEntry<MonsterContent>(monsterId);
    return monster && !!monster.postFel === postFel
      ? leveledRows(monster.drops, levels[placedAt] ?? 0)
      : [];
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
  return `${!!item.postFel}:${isInfusionMaterial(item)}:${item.rarity}:${chaosLevelBand(level)}`;
}

// Only rows from the item's own side of Fel count, so a pre-Fel item seen only after Fel stays put.
function chaosItemLevels(
  rows: ChaosLeveledRow[],
  postFel: boolean,
): [ItemId, number][] {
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
  return (Object.entries(levels) as [ItemId, number][]).filter(([id]) => {
    const item = getEntry<ItemContent>(id);
    return (
      !!item &&
      !item.keyItem &&
      !item.unobtainable &&
      !!item.postFel === postFel &&
      !currencies.has(id)
    );
  });
}

function chaosItemTable(
  preFelRows: ChaosLeveledRow[],
  postFelRows: ChaosLeveledRow[],
  rng: PRNG,
): ChaosTable<ItemId> {
  const levels = Object.fromEntries([
    ...chaosItemLevels(preFelRows, false),
    ...chaosItemLevels(postFelRows, true),
  ]) as Record<ItemId, number>;

  return chaosShuffleBuckets(
    Object.keys(levels) as ItemId[],
    (id) => itemBucket(getEntry<ItemContent>(id) as ItemContent, levels[id]),
    rng,
  );
}

// Gear bands on its own level requirement, so a slot hands out gear of the same strength.
function chaosEquipmentIds(
  rows: ChaosLeveledRow[],
  postFel: boolean,
): EquipmentId[] {
  return compact(
    rows.map(([row]) => ('equipmentId' in row ? row.equipmentId : undefined)),
  ).filter((id) => {
    const equipment = getEntry<EquipmentContent>(id);
    return (
      !!equipment && !equipment.unobtainable && !!equipment.postFel === postFel
    );
  });
}

function chaosEquipmentTable(
  preFelRows: ChaosLeveledRow[],
  postFelRows: ChaosLeveledRow[],
  rng: PRNG,
): ChaosTable<EquipmentId> {
  return chaosShuffleBuckets(
    [
      ...chaosEquipmentIds(preFelRows, false),
      ...chaosEquipmentIds(postFelRows, true),
    ],
    (id) => {
      const equipment = getEntry<EquipmentContent>(id) as EquipmentContent;
      return `${!!equipment.postFel}:${equipment.type}:${equipment.rarity}:${chaosLevelBand(equipment.levelRequirement)}`;
    },
    rng,
  );
}

export function chaosDropTables(
  monsters: ChaosTable<MonsterId>,
  rng: PRNG,
): Pick<GameStateChaos, 'items' | 'equipment'> {
  const preFelRows = [
    ...encounterRows(false),
    ...monsterRows(monsters, false),
    ...townRows(),
    ...caravanRows(),
  ];
  const postFelRows = [...encounterRows(true), ...monsterRows(monsters, true)];

  return {
    items: chaosItemTable(preFelRows, postFelRows, rng),
    equipment: chaosEquipmentTable(preFelRows, postFelRows, rng),
  };
}
