import {
  chaosLevelBand,
  chaosMinLevels,
  chaosShuffleBuckets,
} from '@helpers/chaos/chaos-shuffle';
import { encounterFightMonsterIsGuaranteed } from '@helpers/combat/monster';
import { getEntriesByType, getEntry } from '@helpers/content/content';
import { finalCollectibleId } from '@helpers/item/collectibles';
import type {
  ChaosTable,
  EncounterContent,
  EncounterRandomContent,
  MonsterContent,
  MonsterId,
  RegionContent,
  TownContent,
} from '@interfaces';
import type { PRNG } from 'seedrandom';

function encounterAppearances(): [MonsterId, number][] {
  return getEntriesByType<EncounterContent>('encounter').flatMap((encounter) =>
    encounter.fights.flatMap((fight) =>
      fight.monsters.map(
        (entry) =>
          [entry.monsterId, encounter.levelRange.min] as [MonsterId, number],
      ),
    ),
  );
}

function randomEncounterAppearances(): [MonsterId, number][] {
  return getEntriesByType<EncounterRandomContent>('encounterrandom').flatMap(
    (encounter) =>
      encounter.creaturePool.map(
        (entry) =>
          [entry.monsterId, encounter.levelRange.min] as [MonsterId, number],
      ),
  );
}

function raidAppearances(): [MonsterId, number][] {
  return getEntriesByType<TownContent>('town').flatMap(({ defense }) =>
    defense.assaulter.monsterIds.map(
      (monsterId) =>
        [monsterId, defense.assaulter.level.min] as [MonsterId, number],
    ),
  );
}

// Every monster the party can fight, at the lowest level it's met.
export function chaosMonsterHomeLevels(): Partial<Record<MonsterId, number>> {
  return chaosMinLevels([
    ...encounterAppearances(),
    ...randomEncounterAppearances(),
    ...raidAppearances(),
  ]);
}

function sealEncounterIds(): Set<string> {
  return new Set(
    getEntriesByType<RegionContent>('region').map(
      (region) => region.seal.sealEncounterId,
    ),
  );
}

function isSealFinale(
  encounter: EncounterContent,
  fightIndex: number,
  sealIds: Set<string>,
): boolean {
  return (
    sealIds.has(encounter.id) && fightIndex === encounter.fights.length - 1
  );
}

// A seal boss is met only in a seal's last fight; its adds also turn up elsewhere.
function sealBossMonsterIds(): MonsterId[] {
  const sealIds = sealEncounterIds();
  const encounters = getEntriesByType<EncounterContent>('encounter');
  const metElsewhere = new Set([
    ...encounters.flatMap((encounter) =>
      encounter.fights
        .filter((_, index) => !isSealFinale(encounter, index, sealIds))
        .flatMap((fight) => fight.monsters.map((entry) => entry.monsterId)),
    ),
    ...randomEncounterAppearances().map(([monsterId]) => monsterId),
    ...raidAppearances().map(([monsterId]) => monsterId),
  ]);

  return encounters
    .filter((encounter) => sealIds.has(encounter.id))
    .flatMap((encounter) => encounter.fights.at(-1)?.monsters ?? [])
    .map((entry) => entry.monsterId)
    .filter((monsterId) => !metElsewhere.has(monsterId));
}

// Bonus spawns rolled on a chance, like treasure monsters, keep their rarity.
function chanceSpawnMonsterIds(): MonsterId[] {
  return getEntriesByType<EncounterContent>('encounter').flatMap((encounter) =>
    encounter.fights.flatMap((fight) =>
      fight.monsters
        .filter((entry) => !encounterFightMonsterIsGuaranteed(entry))
        .map((entry) => entry.monsterId),
    ),
  );
}

// Fel's fights stay as written, since the run ends on them.
function finalEncounterMonsterIds(): MonsterId[] {
  const finalId = finalCollectibleId();
  return getEntriesByType<EncounterContent>('encounter')
    .filter((encounter) =>
      encounter.completionRewards.some(
        (reward) =>
          reward.kind === 'Collectible' && reward.collectibleId === finalId,
      ),
    )
    .flatMap((encounter) =>
      encounter.fights.flatMap((fight) =>
        fight.monsters.map((entry) => entry.monsterId),
      ),
    );
}

// Monsters that can show up several at once, so a lone boss never fills a crowded fight.
function crowdedMonsterIds(): Set<MonsterId> {
  const repeated = getEntriesByType<EncounterContent>('encounter').flatMap(
    (encounter) =>
      encounter.fights.flatMap((fight) => {
        const ids = fight.monsters.map((entry) => entry.monsterId);
        return ids.filter((id, index) => ids.indexOf(id) !== index);
      }),
  );
  return new Set([
    ...repeated,
    ...randomEncounterAppearances().map(([monsterId]) => monsterId),
    ...raidAppearances().map(([monsterId]) => monsterId),
  ]);
}

export function chaosMonsterTable(rng: PRNG): ChaosTable<MonsterId> {
  const levels = chaosMonsterHomeLevels();
  const fixed = new Set([
    ...sealBossMonsterIds(),
    ...chanceSpawnMonsterIds(),
    ...finalEncounterMonsterIds(),
  ]);
  const crowded = crowdedMonsterIds();
  const ids = (Object.keys(levels) as MonsterId[]).filter(
    (id) => !fixed.has(id),
  );

  // Post-Fel monsters only trade places with each other, so none leaks into a pre-Fel fight.
  return chaosShuffleBuckets(
    ids,
    (id) => {
      const monster = getEntry<MonsterContent>(id);
      return `${!!monster?.postFel}:${crowded.has(id)}:${monster?.rarity}:${chaosLevelBand(levels[id] ?? 0)}`;
    },
    rng,
  );
}
