import { ledgerBackfill, ledgerMark, recordPrune } from '@felfhenor/core';
import { backfillDiscoveredTraders } from '@helpers/caravan/caravan';
import { pruneInvalidChaos } from '@helpers/chaos/chaos-table';
import { backfillCombatResistances } from '@helpers/combat/combat-create';
import { combatOrdersWithJobDefaults } from '@helpers/combat/combat-order';
import { pruneInvalidCommissions } from '@helpers/commission/commission-tick';
import { contentExists } from '@helpers/content/content';
import {
  craftQueueOrphanedEquipment,
  pruneInvalidCraftQueues,
} from '@helpers/crafting/crafting';
import {
  migrateTradeskillStateKeys,
  retrofitTradeskillXp,
} from '@helpers/crafting/tradeskill';
import {
  backfillDecreeClauseRiskTolerance,
  pruneInvalidDecreeGatherClauses,
} from '@helpers/decree/decree';
import { defaultGameState, GAMESTATE_VERSION } from '@helpers/defaults';
import { pruneInvalidEdicts } from '@helpers/edict/edict';
import { pruneInvalidHappenings } from '@helpers/happening/happening-migrate';
import { pruneInvalidBurstSkills } from '@helpers/hero/burst-skill';
import { retrofitPartyXp } from '@helpers/hero/character-progress';
import { pruneInvalidGlobalEffects } from '@helpers/hero/global-effect-prune';
import {
  globalEffectSumsFor,
  recomputeGlobalEffectSums,
} from '@helpers/hero/global-effect-state';
import { pruneInvalidPartyEquipment } from '@helpers/hero/party';
import { stateRegaliaMigrate } from '@helpers/hero/regalia-state';
import { characterSkillTreesMigrate } from '@helpers/hero/skill-tree';
import { grantFoundingStoneIfMissing } from '@helpers/item/collectibles';
import { dropPityKeyIsValid } from '@helpers/item/drop-pity';
import {
  backfillEquipmentBlock,
  backfillEquipmentItem,
  repairSplitEquippedItems,
} from '@helpers/item/equipment';
import { applyMaterialDelta } from '@helpers/item/materials';
import { pruneInvalidArmoryItems } from '@helpers/kingdom/armory';
import { syncArmoryGlobalEffects } from '@helpers/kingdom/armory-global-effects';
import { pruneInvalidActiveAstralProjectorSpells } from '@helpers/kingdom/astral-projector';
import {
  repairInvalidBestiaryLevels,
  syncBestiaryAnalyzed,
} from '@helpers/kingdom/bestiary';
import { pruneInvalidLootFilters } from '@helpers/kingdom/loot-filter';
import { getMap } from '@helpers/maps';
import { repairUnwalkableCurrentLocation } from '@helpers/pathfinding/pathfinding';
import { rngSeedCode } from '@helpers/rng';
import { rngRunReset } from '@helpers/rng-run';
import { runStatsBackfillTracking } from '@helpers/run-stats/run-stats';
import {
  gamestate,
  gamestateTickEnd,
  gamestateTickStart,
  saveGameState,
  setGameState,
} from '@helpers/state-game';
import { defaultOptions, options, setOptions } from '@helpers/state-options';
import { retrofitTasks } from '@helpers/task/task-migrate';
import { pruneInvalidTowns } from '@helpers/town/town-prune';
import { pruneInvalidHomeNode } from '@helpers/town/town-spawn';
import { pruneInvalidCharacterTeachings } from '@helpers/trainer/trainer';
import { TUTORIAL_CATALOG } from '@helpers/tutorial/tutorial-catalog';
import { workerAssignmentIsValid } from '@helpers/worker/worker-assignment';
import { workerCraftOrphanedMaterials } from '@helpers/worker/worker-crafting';
import {
  isWorkerContentKnown,
  pruneInvalidWorkerStates,
} from '@helpers/worker/worker-discovery';
import { pruneInvalidWorldNodeDevelopmentLevels } from '@helpers/world-node/world-node-development';
import {
  WORLD_NODE_DEVELOPABLE_TYPES,
  WORLD_NODE_DEVELOPMENT_SLICES,
  worldNodeDevelopable,
  worldNodesDevelopedPastStart,
} from '@helpers/world-node/world-node-development-state';
import { allGatherableMaterialIds } from '@helpers/world-node/world-node-gathering';
import {
  worldNodeByName,
  worldNodesOfType,
  worldNodeTown,
} from '@helpers/world-node/world-nodes';
import type {
  AutoModeState,
  DecreeRiskLevel,
  GameState,
  GameStateDiscoveredMaterials,
  GameStateMaterials,
  GameStateVisitedWorldNodes,
  MaterialId,
} from '@interfaces';
import { merge } from 'es-toolkit/compat';

// Backfill for pre-materials-discovery-tracking saves - anything currently held was obviously found already.
function backfillLegacyDiscoveredMaterials(
  discoveredMaterials: GameStateDiscoveredMaterials,
  materials: GameStateMaterials,
): GameStateDiscoveredMaterials {
  const backfilled = { ...discoveredMaterials };

  (Object.keys(materials) as MaterialId[]).forEach((materialId) => {
    ledgerMark(backfilled, materialId, materials[materialId].foundAt);
  });

  return backfilled;
}

// Backfill for pre-discovery-tracking saves: existing material progress with no recorded visits means treat every GatherNode as found.
// Version-gated because a new game's starting gold alone would otherwise look like legacy progress.
function backfillLegacyGatherNodeVisits(
  visitedWorldNodes: GameStateVisitedWorldNodes,
  materials: GameStateMaterials,
  version: number,
): GameStateVisitedWorldNodes {
  const isLegacySave = version < 2;
  const hasNoRecordedVisits = Object.keys(visitedWorldNodes).length === 0;
  const hasExistingProgress = Object.keys(materials).length > 0;

  if (!isLegacySave || !hasNoRecordedVisits || !hasExistingProgress)
    return visitedWorldNodes;

  return ledgerBackfill(
    visitedWorldNodes,
    worldNodesOfType('GatherNode').map((entry) => entry.nodeName),
  );
}

function visitedTownNodeNames(state: GameState): string[] {
  return worldNodesOfType('NonPlayerKingdom')
    .filter((entry) => {
      const townId = worldNodeTown(entry)?.id;
      return (
        !!townId && state.world.towns[townId]?.firstVisitedAtTick !== undefined
      );
    })
    .map((entry) => entry.nodeName);
}

// Pre-ledger saves: every node the party developed, fought at, entered as a town, or calls home was visited.
function legacyVisitedNodeNames(state: GameState): string[] {
  const sums = globalEffectSumsFor(state);
  return [
    ...visitedTownNodeNames(state),
    ...worldNodesDevelopedPastStart(state, sums, 'shrine'),
    ...worldNodesDevelopedPastStart(state, sums, 'outpost'),
    ...Object.values(state.bestiary).flatMap((entry) => entry.foundAtNodes),
    ...(state.world.homeNodeName ? [state.world.homeNodeName] : []),
  ].filter((nodeName) => !!worldNodeByName(nodeName));
}

// Revealed nodes count too: their map was on screen.
function visitedNodeMapNames(state: GameState): string[] {
  const nodeNames = [
    ...Object.keys(state.visitedWorldNodes),
    ...Object.keys(state.worldDiscoveries),
  ];

  return nodeNames.flatMap((nodeName) => {
    const mapName = worldNodeByName(nodeName)?.mapName;
    return mapName ? [mapName] : [];
  });
}

function setMigratingLiveState(newState: GameState): void {
  setGameState(
    { ...newState, globalEffectSums: globalEffectSumsFor(newState) },
    false,
  );
}

export function migrateGameState() {
  // Pre-rename saves recorded only GatherNode visits, under `discoveredGatherNodes`.
  const { discoveredGatherNodes, ...state } = gamestate() as GameState & {
    discoveredGatherNodes?: GameStateVisitedWorldNodes;
  };
  const remappedState = {
    ...state,
    tradeskills: migrateTradeskillStateKeys(state.tradeskills ?? {}),
    globalEffects: pruneInvalidGlobalEffects(state.globalEffects ?? []),
    visitedWorldNodes: { ...discoveredGatherNodes, ...state.visitedWorldNodes },
  };
  const newState = merge(defaultGameState(), remappedState);
  // Repaired before going live: pity pruning reads completion rewards through it.
  newState.chaos = pruneInvalidChaos(newState.chaos);
  newState.meta.seed ||= rngSeedCode();

  // Validators below read live slices an older save may lack, and sums that may predate fields they need.
  setMigratingLiveState(newState);

  // Pre-per-clause-risk saves stored this on `world.autoMode` directly; the field no longer exists on `AutoModeState`.
  const legacyAutoMode = newState.world.autoMode as AutoModeState & {
    riskTolerance?: DecreeRiskLevel;
  };
  const legacyRiskTolerance = legacyAutoMode.riskTolerance ?? 'Medium';
  delete legacyAutoMode.riskTolerance;

  newState.armory = newState.armory.map(backfillEquipmentItem);
  newState.world.party = newState.world.party.map((character) => ({
    ...character,
    equipment: backfillEquipmentBlock(character.equipment),
    combatOrders: combatOrdersWithJobDefaults(
      character.combatOrders ?? {},
      character.jobId,
    ),
    teachings: pruneInvalidCharacterTeachings(character.teachings),
    burstSkills: pruneInvalidBurstSkills(character.burstSkills),
    ...characterSkillTreesMigrate(character),
  }));
  newState.world.party = newState.world.party.map((character) => {
    const { equipment, extras } = repairSplitEquippedItems(character.equipment);
    newState.armory.push(...extras);
    return { ...character, equipment };
  });
  stateRegaliaMigrate(newState);
  if (newState.world.combat) backfillCombatResistances(newState.world.combat);

  newState.edicts = pruneInvalidEdicts(newState.edicts);
  newState.legacyClearedEdicts = pruneInvalidEdicts(
    newState.legacyClearedEdicts,
  );
  newState.runStats.heroes = recordPrune(newState.runStats.heroes, (id) =>
    newState.world.party.some((character) => character.id === id),
  );

  newState.armory = pruneInvalidArmoryItems(newState.armory);
  newState.materials = recordPrune(newState.materials, contentExists);
  newState.discoveredMaterials = recordPrune(
    newState.discoveredMaterials,
    contentExists,
  );
  newState.discoveredMaterials = backfillLegacyDiscoveredMaterials(
    newState.discoveredMaterials,
    newState.materials,
  );
  newState.lootFilters = pruneInvalidLootFilters(newState.lootFilters);
  newState.discoveredEquipment = recordPrune(
    newState.discoveredEquipment,
    contentExists,
  );
  newState.discoveredCaravans = recordPrune(
    newState.discoveredCaravans,
    contentExists,
  );
  newState.discoveredTraders = backfillDiscoveredTraders(
    newState.discoveredTraders,
    newState.world.caravans,
  );
  newState.discoveredTraders = recordPrune(
    newState.discoveredTraders,
    contentExists,
  );
  newState.discoveredTrainers = recordPrune(
    newState.discoveredTrainers,
    contentExists,
  );
  newState.world.commissions = pruneInvalidCommissions(
    newState.world.commissions,
  );
  newState.world.towns = pruneInvalidTowns(newState.world.towns);
  newState.world.homeNodeName = pruneInvalidHomeNode(
    newState.world.homeNodeName,
  );
  newState.collectibles = recordPrune(newState.collectibles, contentExists);
  newState.collectibles = grantFoundingStoneIfMissing(newState.collectibles);
  newState.discoveredRecipes = recordPrune(
    newState.discoveredRecipes,
    contentExists,
  );
  newState.visitedWorldNodes = recordPrune(
    newState.visitedWorldNodes,
    (nodeName) => !!worldNodeByName(nodeName),
  );
  newState.clearedWorldNodes = recordPrune(
    newState.clearedWorldNodes,
    (nodeName) => !!worldNodeByName(nodeName),
  );
  newState.happenings = pruneInvalidHappenings(newState.happenings);
  newState.visitedWorldNodes = backfillLegacyGatherNodeVisits(
    newState.visitedWorldNodes,
    newState.materials,
    newState.meta.version,
  );
  newState.visitedWorldNodes = ledgerBackfill(
    newState.visitedWorldNodes,
    legacyVisitedNodeNames(newState),
  );
  newState.runStats = runStatsBackfillTracking(
    newState.runStats,
    newState.clock.numTicks,
    newState.meta.version,
  );
  newState.meta.version = GAMESTATE_VERSION;
  WORLD_NODE_DEVELOPABLE_TYPES.forEach((type) => {
    const slice = WORLD_NODE_DEVELOPMENT_SLICES[type];
    newState[slice] = pruneInvalidWorldNodeDevelopmentLevels(
      newState[slice],
      (nodeName) => {
        const content = worldNodeDevelopable(nodeName);
        return content?.__type === type ? content : undefined;
      },
    );
  });
  newState.worldDiscoveries = recordPrune(
    newState.worldDiscoveries,
    (nodeName) => !!worldNodeByName(nodeName),
  );
  newState.world.autoMode.clauses = pruneInvalidDecreeGatherClauses(
    newState.world.autoMode.clauses,
    allGatherableMaterialIds(),
  );
  newState.world.autoMode.clauses = backfillDecreeClauseRiskTolerance(
    newState.world.autoMode.clauses,
    legacyRiskTolerance,
  );
  newState.dropPity = recordPrune(newState.dropPity, dropPityKeyIsValid);
  newState.bestiary = recordPrune(newState.bestiary, contentExists);
  newState.bestiary = repairInvalidBestiaryLevels(newState.bestiary);
  newState.bestiary = syncBestiaryAnalyzed(newState.bestiary);
  newState.discoveredWorkers = recordPrune(
    newState.discoveredWorkers,
    isWorkerContentKnown,
  );
  newState.tutorials = recordPrune(newState.tutorials, (id) =>
    TUTORIAL_CATALOG.some((t) => t.id === id),
  );
  newState.armory = [
    ...newState.armory,
    ...craftQueueOrphanedEquipment(newState.tradeskills),
  ];
  newState.tradeskills = pruneInvalidCraftQueues(newState.tradeskills);
  newState.world.party = pruneInvalidPartyEquipment(
    newState.world.party,
    globalEffectSumsFor(newState),
  );
  newState.world.currentLocation = repairUnwalkableCurrentLocation(
    newState.world.currentLocation,
  );
  newState.discoveredMaps = ledgerBackfill(newState.discoveredMaps, [
    newState.world.currentLocation.mapName,
    ...visitedNodeMapNames(newState),
  ]);
  newState.discoveredMaps = recordPrune(
    newState.discoveredMaps,
    (mapName) => !!getMap(mapName),
  );
  newState.regionIntros = recordPrune(
    newState.regionIntros,
    (mapName) => !!getMap(mapName),
  );

  // Worker validation reads the ledgers backfilled above from the live state.
  setMigratingLiveState(newState);
  const prunedWorkers = pruneInvalidWorkerStates(
    newState.workers,
    workerAssignmentIsValid,
  );
  workerCraftOrphanedMaterials(newState.workers, prunedWorkers).forEach(
    ({ itemId, quantity }) => applyMaterialDelta(newState, itemId, quantity),
  );
  newState.workers = prunedWorkers;

  newState.world.party = retrofitPartyXp(newState.world.party);
  newState.tradeskills = retrofitTradeskillXp(newState.tradeskills);

  newState.discoveredAstralProjectorSpells = recordPrune(
    newState.discoveredAstralProjectorSpells,
    contentExists,
  );
  newState.activeAstralProjectorSpells =
    pruneInvalidActiveAstralProjectorSpells(
      newState.activeAstralProjectorSpells,
    );

  newState.tasks = recordPrune(newState.tasks, contentExists);
  newState.tasks = retrofitTasks(newState);

  // Always recomputed fresh on load - guards against saves predating this field, and
  // against authored effects changing on content the save already owns/has active.
  recomputeGlobalEffectSums(newState);
  syncArmoryGlobalEffects(newState);

  setGameState(newState, false);
  rngRunReset();
  gamestateTickStart();
  gamestateTickEnd();
  saveGameState();
}

export function migrateOptionsState() {
  const state = options();

  const newState = merge(defaultOptions(), state);
  delete (newState as Partial<Record<string, unknown>>)['uiTheme'];

  const legacy = state as Partial<Record<string, unknown>>;
  if (legacy['debugAllowBackgroundOperations'] === true)
    newState.runInBackground = true;
  delete (newState as Partial<Record<string, unknown>>)[
    'debugAllowBackgroundOperations'
  ];
  // Was a debug-only slider, so players never chose it; everyone starts on the new default.
  delete (newState as Partial<Record<string, unknown>>)['debugSaveInterval'];

  setOptions(newState);
}
