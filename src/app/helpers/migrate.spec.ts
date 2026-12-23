// @vitest-environment jsdom
import { OUTPOST_TELEPORT_LEVEL } from '@helpers/config';
import { ensureCaravan } from '@helpers/content/ensure-caravan';
import { ensureEdict } from '@helpers/content/ensure-edict';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import {
  ensureGathering,
  ensureGatherResult,
} from '@helpers/content/ensure-gathernode';
import { ensureGlobalEffect } from '@helpers/content/ensure-globaleffect';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import {
  ensureCollectible,
  ensureEquipment,
  ensureItem,
} from '@helpers/content/ensure-item';
import { ensureJob } from '@helpers/content/ensure-job';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { ensureOutpost } from '@helpers/content/ensure-outpost';
import { ensureRecipe } from '@helpers/content/ensure-recipe';
import {
  ensureShrine,
  ensureShrineLevel,
} from '@helpers/content/ensure-shrine';
import { ensureSkill } from '@helpers/content/ensure-skill';
import { ensureTask } from '@helpers/content/ensure-task';
import { ensureTown } from '@helpers/content/ensure-town';
import { ensureTradeskill } from '@helpers/content/ensure-tradeskill';
import {
  ensureTrainer,
  ensureTrainerTeaching,
} from '@helpers/content/ensure-trainer';
import { ensureWorker } from '@helpers/content/ensure-worker';
import { tradeskillXpForLevel } from '@helpers/crafting/tradeskill';
import {
  defaultGameState,
  defaultStats,
  defaultTradeskillBuilding,
  defaultWorkerStats,
  GAMESTATE_VERSION,
} from '@helpers/defaults';
import { characterXpForLevel } from '@helpers/hero/party';
import { migrateGameState, migrateOptionsState } from '@helpers/migrate';
import { gamestate } from '@helpers/state-game';
import { defaultOptions, options, setOptions } from '@helpers/state-options';
import { defaultWorkerState } from '@helpers/worker/worker-progression';
import type {
  AutoModeState,
  CaravanId,
  Character,
  CollectibleId,
  DecreeClause,
  DecreeClauseId,
  EdictId,
  EncounterId,
  EquipmentId,
  EquipmentSkillId,
  GameOptions,
  GameState,
  GatheringId,
  GlobalEffect,
  GlobalEffectId,
  GlobalEffectSums,
  ItemId,
  JobId,
  MonsterId,
  OutpostId,
  RecipeId,
  ShrineId,
  TaskId,
  TownId,
  TradeskillId,
  TrainerId,
  TrainerTeachingId,
  WorkerId,
} from '@interfaces';
import { omit } from 'es-toolkit';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

import {
  buildCharacter,
  buildCommissionNodeState,
  buildCraftQueueEntry,
  buildEquipmentItem,
  buildTownNodeState,
} from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { locationOf, seedWorldNodes } from '@/testing/world';

const sword = ensureEquipment({
  id: 'sword' as EquipmentId,
  name: 'Sword',
  type: 'Sword',
});
const ore = ensureItem({ id: 'ore' as ItemId, name: 'Ore' });
const ruby = ensureCollectible({ id: 'ruby' as CollectibleId, name: 'Ruby' });
const foundingStone = ensureCollectible({
  id: 'founding-stone' as CollectibleId,
  name: 'Founding Stone',
});
const cloak = ensureRecipe({ id: 'cloak' as RecipeId, name: 'Cloak' });
const smithing = ensureTradeskill({
  id: 'smithing' as TradeskillId,
  name: 'Smithing',
});
const warrior = ensureJob({ id: 'warrior' as JobId, name: 'Warrior' });
const lunge = ensureTrainerTeaching({
  id: 'lunge' as TrainerTeachingId,
  name: 'Lunge',
});
const trainer = ensureTrainer({ id: 'trainer' as TrainerId, name: 'Trainer' });
const goblin = ensureMonster({ id: 'goblin' as MonsterId, name: 'Goblin' });
const might = ensureEdict({ id: 'might' as EdictId, name: 'Edict of Might' });
const content = [
  sword,
  ore,
  ruby,
  cloak,
  smithing,
  warrior,
  lunge,
  trainer,
  goblin,
  might,
];

function gone<T extends string>(id: string) {
  return `gone-${id}` as T;
}

// Runs the real migration over a save seeded from defaults, as a loaded save would be.
function migrate(edit: (save: GameState) => void): GameState {
  seedGamestate(edit);
  migrateGameState();
  return gamestate();
}

describe('migrateGameState', () => {
  it('drops save entries whose content no longer exists, keeping the rest', () => {
    seedContent(content);

    const migrated = migrate((save) => {
      save.armory = [
        buildEquipmentItem(sword.id),
        buildEquipmentItem(gone('gear')),
      ];
      save.materials = {
        [ore.id]: { quantity: 5, foundAt: 1 },
        [gone<ItemId>('ore')]: { quantity: 2, foundAt: 1 },
      };
      save.discoveredEquipment = {
        [sword.id]: { foundAt: 1 },
        [gone<EquipmentId>('gear')]: { foundAt: 1 },
      };
      save.collectibles = {
        [ruby.id]: { quantity: 1, foundAt: 1 },
        [gone<CollectibleId>('ruby')]: { quantity: 1, foundAt: 1 },
      };
      const kill = {
        foundAt: 1,
        kills: 1,
        minLevelFound: 1,
        maxLevelFound: 1,
        foundAtNodes: [],
        analyzed: false,
      };
      save.bestiary = { [goblin.id]: kill, [gone<MonsterId>('goblin')]: kill };
      save.discoveredRecipes = {
        [cloak.id]: { foundAt: 1 },
        [gone<RecipeId>('recipe')]: { foundAt: 1 },
      };
      save.discoveredTrainers = {
        [trainer.id]: { foundAt: 1 },
        [gone<TrainerId>('trainer')]: { foundAt: 1 },
      };
      save.edicts = [
        might.id,
        gone<EdictId>('edict'),
        ore.id as unknown as EdictId,
        might.name as EdictId,
      ];
      save.world.party = [
        buildCharacter({
          equipment: {
            ...buildCharacter().equipment,
            Weapon: buildEquipmentItem(sword.id),
            Armor: buildEquipmentItem(gone('gear')),
          },
          teachings: {
            [warrior.id]: [lunge.id, gone<TrainerTeachingId>('teaching')],
          },
        }),
      ];
    });

    expect(migrated.armory.map((item) => item.equipmentId)).toEqual([sword.id]);
    expect(Object.keys(migrated.materials)).toEqual([ore.id]);
    expect(Object.keys(migrated.discoveredEquipment)).toEqual([sword.id]);
    expect(Object.keys(migrated.collectibles)).toEqual([ruby.id]);
    expect(Object.keys(migrated.bestiary)).toEqual([goblin.id]);
    expect(Object.keys(migrated.discoveredRecipes)).toEqual([cloak.id]);
    expect(Object.keys(migrated.discoveredTrainers)).toEqual([trainer.id]);
    expect(migrated.edicts).toEqual([might.id]);

    const [hero] = migrated.world.party;
    expect(hero.equipment.Weapon?.equipmentId).toBe(sword.id);
    expect(hero.equipment.Armor).toBeUndefined();
    expect(hero.teachings).toEqual({ [warrior.id]: [lunge.id] });
  });

  it('loads a save from before edicts, recalculating heroes with none', () => {
    seedContent(content);

    const migrated = migrate((save) => {
      delete (save as Partial<GameState>).edicts;
      save.world.party = [buildCharacter({ jobId: warrior.id })];
    });

    expect(migrated.edicts).toEqual([]);
    expect(migrated.world.party).toHaveLength(1);
  });

  it('keeps an edict hero percent on a save whose sums predate it', () => {
    const heroic = ensureEdict({
      id: 'heroic' as EdictId,
      name: 'Edict of Heroic Might',
      effects: [{ effectType: 'GainStatPercent', value: 25 }],
    });
    const knight = ensureJob({
      id: 'knight' as JobId,
      name: 'Knight',
      baseStats: { ...defaultStats(), Health: 100 },
    });
    seedContent([...content, heroic, knight]);

    const migrated = migrate((save) => {
      save.edicts = [heroic.id];
      save.world.party = [buildCharacter({ jobId: knight.id, level: 1 })];
      const sums = save.globalEffectSums as Partial<GlobalEffectSums>;
      delete sums.heroStatPercents;
      delete sums.enemyStatPercents;
    });

    expect(migrated.globalEffectSums.heroStatPercents.Health).toBe(25);
    expect(migrated.world.party[0].stats.Health).toBe(125);
  });

  it('re-pairs a chaos shuffle around a removed collectible so both survivors stay obtainable', () => {
    seedContent([ruby, foundingStone]);
    const removed = gone<CollectibleId>('scroll');
    const migrated = migrate((save) => {
      Object.assign(save.chaos, { seed: 'phase-one leftover' });
      save.chaos.collectibles = {
        [ruby.id]: removed,
        [removed]: foundingStone.id,
        [foundingStone.id]: ruby.id,
      };
    });

    expect(migrated.chaos).not.toHaveProperty('seed');
    expect(migrated.chaos.collectibles).toEqual({
      [foundingStone.id]: ruby.id,
      [ruby.id]: foundingStone.id,
    });
  });

  it('fills in whatever an older save is missing from the current defaults', () => {
    const migrated = migrate((save) => {
      const legacy = save as Partial<GameState>;
      delete legacy.discoveredTrainers;
      delete legacy.workers;
      delete legacy.chaos;
      delete (save.meta as Partial<GameState['meta']>).seed;
      delete (save.world as Partial<GameState['world']>).autoMode;
    });

    const defaults = defaultGameState();
    expect(migrated.discoveredTrainers).toEqual(defaults.discoveredTrainers);
    expect(migrated.chaos).toEqual(defaults.chaos);
    expect(migrated.meta.seed).toMatch(/^[A-Z2-9]{8}$/);
    expect(migrated.workers).toEqual(defaults.workers);
    expect(migrated.world.autoMode).toEqual(defaults.world.autoMode);
  });

  it('grants the Founding Stone once, without touching one already owned', () => {
    seedContent([foundingStone]);

    expect(migrate(() => {}).collectibles[foundingStone.id]).toEqual({
      quantity: 1,
      foundAt: expect.any(Number),
    });

    const owned = { quantity: 3, foundAt: 1 };
    expect(
      migrate((save) => (save.collectibles[foundingStone.id] = owned))
        .collectibles[foundingStone.id],
    ).toEqual(owned);
  });

  it('rescales hero and tradeskill xp to the current curve, never past it', () => {
    seedContent([smithing]);

    const migrated = migrate((save) => {
      save.world.party = [
        { ...buildCharacter({ level: 5 }), xp: { current: 10, maximum: 1 } },
        { ...buildCharacter({ level: 5 }), xp: { current: 1e9, maximum: 1 } },
      ];
      save.tradeskills[smithing.id] = {
        ...defaultTradeskillBuilding(),
        level: 3,
        xp: { current: 1e9, maximum: 1 },
      };
    });

    const heroMax = characterXpForLevel(5);
    expect(migrated.world.party.map((hero) => hero.xp)).toEqual([
      { current: 10, maximum: heroMax },
      { current: heroMax, maximum: heroMax },
    ]);
    const smithingMax = tradeskillXpForLevel(3);
    expect(migrated.tradeskills[smithing.id].xp).toEqual({
      current: smithingMax,
      maximum: smithingMax,
    });
  });

  it('returns gear reserved by a craft for a removed recipe to the armory', () => {
    seedContent([sword, smithing]);
    const reserved = buildEquipmentItem(sword.id);

    const migrated = migrate((save) => {
      save.tradeskills[smithing.id] = {
        ...defaultTradeskillBuilding(),
        queue: [
          buildCraftQueueEntry({
            recipeId: gone('recipe'),
            reservedEquipment: [reserved],
          }),
        ],
      };
    });

    expect(migrated.tradeskills[smithing.id].queue).toEqual([]);
    expect(migrated.armory).toEqual([reserved]);
  });

  it('collapses a pre-instance-id two-hander backfilled into one phantom copy per slot, without minting a second item', () => {
    const spear = ensureEquipment({
      id: 'spear' as EquipmentId,
      type: 'Spear',
    });
    seedContent([spear]);
    const weaponHalf = buildEquipmentItem(spear.id);
    const phantomHalf = buildEquipmentItem(spear.id);

    const migrated = migrate((save) => {
      save.world.party = [
        buildCharacter({
          equipment: {
            ...buildCharacter().equipment,
            Weapon: weaponHalf,
            Offhand: phantomHalf,
          },
        }),
      ];
    });

    const { equipment } = migrated.world.party[0];
    expect(equipment.Weapon?.id).toBe(weaponHalf.id);
    expect(equipment.Offhand?.id).toBe(weaponHalf.id);
    expect(migrated.armory).toEqual([]);
  });

  describe('world-node visits', () => {
    const groves = ['Wergen Woods', 'Rocky Outcrop'];
    function seedGroves(): void {
      seedContent([ore]);
      seedWorldNodes(groves.map((name) => ({ name, type: 'GatherNode' })));
    }

    it('are granted for every node to a save with material progress from before visits were tracked', () => {
      seedGroves();

      const migrated = migrate((save) => {
        save.meta.version = 1;
        save.materials[ore.id] = { quantity: 5, foundAt: 1 };
      });

      expect(Object.keys(migrated.visitedWorldNodes)).toEqual(groves);
      expect(migrated.meta.version).toBe(GAMESTATE_VERSION);
    });

    it('are left alone for a fresh save or one that already records visits', () => {
      seedGroves();
      expect(migrate(() => {}).visitedWorldNodes).toEqual({});
      expect(
        migrate(
          (save) => (save.materials[ore.id] = { quantity: 5, foundAt: 1 }),
        ).visitedWorldNodes,
      ).toEqual({});

      const visited = { 'Wergen Woods': { foundAt: 1 } };
      expect(
        migrate((save) => {
          save.materials[ore.id] = { quantity: 5, foundAt: 1 };
          save.visitedWorldNodes = visited;
        }).visitedWorldNodes,
      ).toEqual(visited);
    });

    it('carry over gather visits saved under the old key', () => {
      seedGroves();

      const migrated = migrate((save) => {
        Object.assign(save, {
          discoveredGatherNodes: { 'Wergen Woods': { foundAt: 7 } },
        });
      });

      expect(migrated.visitedWorldNodes).toEqual({
        'Wergen Woods': { foundAt: 7 },
      });
      expect(migrated).not.toHaveProperty('discoveredGatherNodes');
    });

    it('carry over under the old key while a worker is assigned to a gather node', () => {
      seedGroves();
      const workerId = 'nell' as WorkerId;
      seedContent([ore, ensureWorker({ id: workerId, name: 'Nell' })]);

      const migrated = migrate((save) => {
        delete (save as Partial<GameState>).visitedWorldNodes;
        Object.assign(save, {
          discoveredGatherNodes: { 'Wergen Woods': { foundAt: 7 } },
        });
        const assignment = { nodeName: 'Wergen Woods', itemId: ore.id };
        save.workers[workerId] = {
          ...defaultWorkerState(),
          status: {
            kind: 'Gathering',
            ...assignment,
            itemsGathered: 0,
            ticksIntoGather: 0,
          },
          assignment,
        };
      });

      expect(migrated.visitedWorldNodes).toEqual({
        'Wergen Woods': { foundAt: 7 },
      });
    });

    it('are backfilled from developed shrines, visited towns and bestiary kills', () => {
      const shrine = ensureShrine({
        id: 'shrine' as ShrineId,
        name: 'Old Shrine',
        levels: [ensureShrineLevel({ costs: [], developTime: 1 })],
      });
      const larsia = ensureTown({ id: 'larsia' as TownId, name: 'Larsia' });
      const unvisitedTown = ensureTown({
        id: 'other' as TownId,
        name: 'Other Town',
      });
      seedContent([shrine, larsia, unvisitedTown, goblin]);
      seedWorldNodes([
        { name: shrine.name, type: 'Shrine' },
        { name: 'Unvisited Shrine', type: 'Shrine' },
        { name: larsia.name, type: 'NonPlayerKingdom' },
        { name: unvisitedTown.name, type: 'NonPlayerKingdom' },
        { name: 'Field Ruins', type: 'ExploreNode' },
      ]);

      const migrated = migrate((save) => {
        save.shrines[shrine.name] = { level: 1 };
        save.world.towns = {
          [larsia.id]: buildTownNodeState({ firstVisitedAtTick: 1 }),
          [unvisitedTown.id]: buildTownNodeState(),
        };
        save.bestiary = {
          [goblin.id]: {
            foundAt: 1,
            kills: 1,
            minLevelFound: 1,
            maxLevelFound: 1,
            foundAtNodes: ['Field Ruins', 'Gone Node'],
            analyzed: false,
          },
        };
      });

      expect(new Set(Object.keys(migrated.visitedWorldNodes))).toEqual(
        new Set(['Field Ruins', larsia.name, shrine.name]),
      );
    });

    it('are backfilled from visited towns on a save from before happenings', () => {
      const larsia = ensureTown({ id: 'larsia' as TownId, name: 'Larsia' });
      seedContent([larsia]);
      seedWorldNodes([{ name: larsia.name, type: 'NonPlayerKingdom' }]);

      const migrated = migrate((save) => {
        delete (save as Partial<GameState>).happenings;
        save.world.towns = {
          [larsia.id]: buildTownNodeState({ firstVisitedAtTick: 1 }),
        };
      });

      expect(Object.keys(migrated.visitedWorldNodes)).toContain(larsia.name);
    });
  });

  // Worker validation runs pathing, outpost and reward checks against the live state.
  it.each([
    [
      'migrates a save from before collectibles like one with none',
      'collectibles',
    ],
    [
      'migrates a save from before discoveredMaps like one with none',
      'discoveredMaps',
    ],
    [
      'migrates a save from before discoveredEquipment like one with none',
      'discoveredEquipment',
    ],
    [
      'migrates a save from before discoveredRecipes like one with none',
      'discoveredRecipes',
    ],
    ['migrates a save from before bestiary like one with none', 'bestiary'],
  ] as const)('%s', (_title, slice) => {
    // Backfilled ledgers stamp the current time.
    const now = vi.spyOn(Date, 'now').mockReturnValue(1);
    onTestFinished(() => now.mockRestore());
    const den = 'Goblin Den';
    const woods = 'Wergen Woods';
    const outpost = ensureOutpost({ id: 'camp' as OutpostId, name: 'Camp' });
    seedContent([
      ...content,
      outpost,
      ensureWorker({ id: 'nell' as WorkerId, name: 'Nell' }),
      ensureWorker({ id: 'bram' as WorkerId, name: 'Bram' }),
      ensureGathering({
        id: 'woods' as GatheringId,
        name: woods,
        gatherResults: [
          ensureGatherResult({
            chance: 10,
            items: [{ itemId: ore.id, quantity: 1 }],
          }),
        ],
      }),
      ensureEncounter({
        id: 'den' as EncounterId,
        name: den,
        completionRewards: [
          ensureDroppedReward({ itemId: ore.id, chance: 100 }),
          ensureDroppedReward({ equipmentId: sword.id, chance: 100 }),
          ensureDroppedReward({ recipeId: cloak.id, chance: 100 }),
          ensureDroppedReward({ collectibleId: ruby.id, chance: 100 }),
        ],
      }),
    ]);
    seedWorldNodes([
      { name: 'The Duchy', type: 'Kingdom' },
      { name: woods, type: 'GatherNode' },
      { name: den, type: 'ExploreNode' },
      { name: outpost.name, type: 'Outpost' },
    ]);

    const migrateWithWorkers = (dropSlice: (save: GameState) => void) =>
      migrate((save) => {
        save.visitedWorldNodes[woods] = { foundAt: 1 };
        save.discoveredMaterials[ore.id] = { foundAt: 1 };
        save.discoveredEquipment[sword.id] = { foundAt: 1 };
        save.discoveredRecipes[cloak.id] = { foundAt: 1 };
        save.collectibles[ruby.id] = { quantity: 1, foundAt: 1 };
        save.outposts[outpost.name] = { level: OUTPOST_TELEPORT_LEVEL };
        save.workers['nell' as WorkerId] = {
          ...defaultWorkerState(),
          assignment: { nodeName: woods, itemId: ore.id },
        };
        save.workers['bram' as WorkerId] = {
          ...defaultWorkerState(),
          assignment: { nodeName: den, itemId: ore.id },
        };
        dropSlice(save);
      });

    const empty = migrateWithWorkers((save) =>
      Object.assign(save, { [slice]: defaultGameState()[slice] }),
    );
    const missing = migrateWithWorkers(
      (save) => delete (save as Partial<GameState>)[slice],
    );

    expect(missing[slice]).toEqual(empty[slice]);
    expect(missing.workers).toEqual(empty.workers);
  });

  it('keeps a gather assignment that only the legacy visit and discovery backfills make valid', () => {
    const woods = 'Wergen Woods';
    const nellId = 'nell' as WorkerId;
    seedContent([
      ...content,
      ensureWorker({
        id: nellId,
        name: 'Nell',
        baseStats: { ...defaultWorkerStats(), stamina: 10 },
      }),
      ensureGathering({
        id: 'woods' as GatheringId,
        name: woods,
        gatherResults: [
          ensureGatherResult({
            chance: 10,
            items: [{ itemId: ore.id, quantity: 1 }],
          }),
        ],
      }),
    ]);
    seedWorldNodes(
      [
        { name: 'The Duchy', type: 'Kingdom', x: 0 },
        { name: woods, type: 'GatherNode', x: 2 },
      ],
      [0, 1, 2].map((x) => ({ x, y: 0 })),
    );
    const assignment = { nodeName: woods, itemId: ore.id };

    const migrated = migrate((save) => {
      save.meta.version = 1;
      save.materials[ore.id] = { quantity: 5, foundAt: 1 };
      save.workers[nellId] = { ...defaultWorkerState(), assignment };
    });

    expect(migrated.workers[nellId].assignment).toEqual(assignment);
  });

  it('drops GatherMaterial clauses no gather node can satisfy anymore', () => {
    const grove = ensureGathering({
      id: 'woods' as GatheringId,
      name: 'Wergen Woods',
      gatherResults: [
        ensureGatherResult({ items: [{ itemId: ore.id, quantity: 1 }] }),
      ],
    });
    seedContent([ore, grove]);
    seedWorldNodes([{ name: grove.name, type: 'GatherNode' }]);
    const gather = (id: string, materialId: ItemId): DecreeClause => ({
      id: id as DecreeClauseId,
      type: 'GatherMaterial',
      materialId,
      targetQuantity: 10,
      enabled: true,
      failureCount: 0,
    });

    const migrated = migrate(
      (save) =>
        (save.world.autoMode.clauses = [
          gather('kept', ore.id),
          gather('dropped', gone('ore')),
        ]),
    );

    expect(migrated.world.autoMode.clauses.map((clause) => clause.id)).toEqual([
      'kept',
    ]);
  });

  describe('the legacy save-wide risk tolerance', () => {
    const levelUp = {
      id: 'level' as DecreeClauseId,
      type: 'LevelUpParty',
      enabled: true,
      failureCount: 0,
    } as DecreeClause;

    function migrateWith(riskTolerance?: string): AutoModeState {
      return migrate((save) => {
        save.world.autoMode.clauses = [levelUp];
        if (riskTolerance) {
          Object.assign(save.world.autoMode, { riskTolerance });
        }
      }).world.autoMode;
    }

    it('moves onto each risk-aware clause and off Auto Mode itself', () => {
      const autoMode = migrateWith('High');

      expect(autoMode.clauses).toEqual([{ ...levelUp, riskTolerance: 'High' }]);
      expect(autoMode).not.toHaveProperty('riskTolerance');
    });

    it('defaults to Medium for a save without one', () => {
      expect(migrateWith().clauses).toEqual([
        { ...levelUp, riskTolerance: 'Medium' },
      ]);
    });
  });

  it('backfills discovered materials from current stock, keeping known discovery times', () => {
    const copper = ensureItem({ id: 'copper' as ItemId, name: 'Copper' });
    seedContent([ore, copper]);

    const migrated = migrate((save) => {
      save.discoveredMaterials = {
        [ore.id]: { foundAt: 500 },
        [gone<ItemId>('ore')]: { foundAt: 1 },
      };
      save.materials = {
        [ore.id]: { quantity: 5, foundAt: 1000 },
        [copper.id]: { quantity: 3, foundAt: 3000 },
        [gone<ItemId>('stock')]: { quantity: 1, foundAt: 1 },
      };
    });

    expect(migrated.discoveredMaterials).toEqual({
      [ore.id]: { foundAt: 500 },
      [copper.id]: { foundAt: 3000 },
    });
  });

  it('backfills visited maps from the current location and visited nodes, dropping maps that are gone', () => {
    const { Kingdom } = seedWorldNodes([
      { name: 'Kingdom', type: 'Kingdom' },
      { name: 'Field Ruins', type: 'ExploreNode', mapName: 'Eastmarch' },
      { name: 'Far Ruins', type: 'ExploreNode', mapName: 'Farlands' },
    ]);

    const migrated = migrate((save) => {
      save.world.currentLocation = locationOf(Kingdom);
      save.worldDiscoveries['Field Ruins'] = { foundAt: 1 };
      save.discoveredMaps['Gone Map'] = { foundAt: 1 };
    });

    expect(new Set(Object.keys(migrated.discoveredMaps))).toEqual(
      new Set(['Eastmarch', Kingdom.mapName]),
    );
  });

  it('moves a party stranded on an unwalkable tile to the kingdom', () => {
    const { Kingdom } = seedWorldNodes([{ name: 'Kingdom', type: 'Kingdom' }]);

    const migrated = migrate(
      (save) =>
        (save.world.currentLocation = { mapName: 'Gone Map', x: 1, y: 1 }),
    );

    expect(migrated.world.currentLocation).toEqual({
      mapName: Kingdom.mapName,
      x: Kingdom.x,
      y: Kingdom.y,
    });
  });

  it('re-keys tradeskills saved under their old names', () => {
    const blacksmithing = ensureTradeskill({
      id: 'blacksmithing-id' as TradeskillId,
      name: 'Blacksmithing',
    });
    seedContent([blacksmithing]);

    const migrated = migrate(
      (save) =>
        (save.tradeskills = {
          [blacksmithing.name as TradeskillId]: {
            ...defaultTradeskillBuilding(),
            level: 7,
          },
        }),
    );

    expect(Object.keys(migrated.tradeskills)).toEqual([blacksmithing.id]);
    expect(migrated.tradeskills[blacksmithing.id].level).toBe(7);
  });

  it("gives heroes from older saves their current job's default combat orders", () => {
    const migrated = migrate((save) => {
      const hero: Partial<Character> = buildCharacter();
      delete hero.combatOrders;
      save.world.party = [hero as Character];
    });

    const hero = migrated.world.party[0];
    expect(hero.combatOrders).toEqual({ [hero.jobId]: [] });
  });

  it('backfills burst skills, maps legacy family names to ids, and drops non-special or unknown entries', () => {
    const inferno = ensureSkill({
      id: 'inferno' as EquipmentSkillId,
      name: 'Inferno',
      family: 'Inferno',
      special: true,
    });
    const strike = ensureSkill({
      id: 'strike' as EquipmentSkillId,
      name: 'Strike',
      family: 'Strike',
    });
    seedContent([warrior, inferno, strike]);

    const migrated = migrate((save) => {
      const legacy: Partial<Character> = buildCharacter();
      delete legacy.burstSkills;
      save.world.party = [
        legacy as Character,
        buildCharacter({
          burstSkills: {
            [warrior.id]: ['strike', 'gone', 'Inferno'] as EquipmentSkillId[],
            [gone<JobId>('job')]: ['inferno' as EquipmentSkillId],
          },
        }),
      ];
    });

    expect(migrated.world.party[0].burstSkills).toEqual({});
    expect(migrated.world.party[1].burstSkills).toEqual({
      [warrior.id]: ['inferno'],
    });
  });

  it('recomputes global effect sums from what the save still owns', () => {
    const charm = ensureCollectible({
      id: 'charm' as CollectibleId,
      name: 'Charm',
      effects: [{ effectType: 'GlobalCombatItemDropRateBoost', value: 5 }],
    });
    seedContent([charm]);

    const migrated = migrate((save) => {
      save.collectibles = {
        [charm.id]: { quantity: 1, foundAt: 1 },
        [gone<CollectibleId>('charm')]: { quantity: 1, foundAt: 1 },
      };
      save.globalEffectSums.combatItemDropRateBoost = 50;
    });

    expect(migrated.globalEffectSums.combatItemDropRateBoost).toBe(5);
  });

  it('loads an active effect saved before effects carried their own list', () => {
    const autoMode = ensureGlobalEffect({
      id: 'auto-mode' as GlobalEffectId,
      name: 'Auto Mode',
      effects: [{ effectType: 'GlobalGoldGainMultiplier', value: 10 }],
    });
    seedContent([autoMode]);

    const migrated = migrate((save) => {
      const legacy = omit(autoMode, ['effects']);
      save.globalEffects = [
        { ...legacy, startTick: 0, expiresAtTick: 1000 } as GlobalEffect,
      ];
    });

    expect(migrated.globalEffects[0].effects).toEqual(autoMode.effects);
    expect(migrated.globalEffectSums.goldGainMultiplierBonus).toBe(10);
  });

  it('drops an armory warning the save no longer has the gear for', () => {
    const overburdened = ensureGlobalEffect({
      id: 'overburdened' as GlobalEffectId,
      name: 'Overburdened',
    });
    seedContent([overburdened]);

    const migrated = migrate((save) => {
      save.globalEffects = [
        { ...overburdened, startTick: 0, expiresAtTick: 1000 },
      ];
    });

    expect(migrated.globalEffects).toEqual([]);
  });

  it('drops world state tied to content that no longer exists', () => {
    const caravan = ensureCaravan({
      id: 'caravan' as CaravanId,
      name: 'Caravan',
    });
    const task = ensureTask({ id: 'task' as TaskId, name: 'Task' });
    const larsia = ensureTown({ id: 'larsia' as TownId, name: 'Larsia' });
    seedContent([caravan, task, larsia]);
    seedWorldNodes([{ name: larsia.name, type: 'NonPlayerKingdom' }]);

    const migrated = migrate((save) => {
      save.world.commissions = {
        [caravan.id]: buildCommissionNodeState(),
        [gone<CaravanId>('caravan')]: buildCommissionNodeState(),
      };
      save.tasks = {
        [task.id]: { progress: 0 },
        [gone<TaskId>('task')]: { progress: 0 },
      };
      save.world.towns = {
        [larsia.id]: buildTownNodeState(),
        [gone<TownId>('town')]: buildTownNodeState(),
      };
      save.world.homeNodeName = 'Gone Town';
    });

    expect(Object.keys(migrated.world.commissions)).toEqual([caravan.id]);
    expect(Object.keys(migrated.tasks)).toEqual([task.id]);
    expect(Object.keys(migrated.world.towns)).toEqual([larsia.id]);
    expect(migrated.world.homeNodeName).toBeUndefined();
  });
});

describe('migrateOptionsState', () => {
  it('drops the removed uiTheme option and fills in missing defaults', () => {
    const stale: Partial<GameOptions> & { uiTheme: string } = {
      ...defaultOptions(),
      uiTheme: 'synthwave',
    };
    delete stale.sfxVolume;
    setOptions(stale as GameOptions);

    migrateOptionsState();

    expect(options()).not.toHaveProperty('uiTheme');
    expect(options().sfxVolume).toBe(defaultOptions().sfxVolume);
  });

  it.each([true, false])(
    'replaces the old debug background flag (%s) with runInBackground',
    (oldValue) => {
      const stale: Partial<GameOptions> & {
        debugAllowBackgroundOperations: boolean;
      } = { ...defaultOptions(), debugAllowBackgroundOperations: oldValue };
      delete stale.runInBackground;
      setOptions(stale as GameOptions);

      migrateOptionsState();

      expect(options()).not.toHaveProperty('debugAllowBackgroundOperations');
      expect(options().runInBackground).toBe(
        oldValue || defaultOptions().runInBackground,
      );
    },
  );

  it('drops the old debug save interval in favor of the autosave default', () => {
    const stale: Partial<GameOptions> & { debugSaveInterval: number } = {
      ...defaultOptions(),
      debugSaveInterval: 1,
    };
    delete stale.autosaveInterval;
    setOptions(stale as GameOptions);

    migrateOptionsState();

    expect(options()).not.toHaveProperty('debugSaveInterval');
    expect(options().autosaveInterval).toBe(defaultOptions().autosaveInterval);
  });
});
