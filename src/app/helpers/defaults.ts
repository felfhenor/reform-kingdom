import {
  LOOT_FILTER_DEFAULT_MIN_ITEM_LEVEL,
  TRADESKILL_XP_START,
} from '@helpers/config';
import { allEquipmentItemTypes } from '@helpers/item/equipment-types';
import { rngUuid } from '@helpers/rng';
import type {
  AutoModeState,
  CombatStatBlock,
  ElementBlock,
  ElementResistanceBlock,
  EquipmentBlock,
  EquipmentItemType,
  GameId,
  GameState,
  GameStateChaos,
  GameStateHappenings,
  GameStateRunStats,
  GameStateTradeskills,
  GatheringState,
  GlobalEffectSums,
  HeroRunStats,
  LootFilterSettings,
  MonsterType,
  StatBlock,
  StatusEffectBlock,
  TradeskillBuildingState,
  TravelState,
  WorkerStatBlock,
} from '@interfaces';

// 2: saves track gather-node visits from creation, so they skip the legacy gather-node backfill.
export const GAMESTATE_VERSION = 4;

export function defaultGameState(): GameState {
  return {
    meta: {
      version: GAMESTATE_VERSION,
      isSetup: false,
      isPaused: false,
      createdAt: Date.now(),
      seed: '',
      titleCrawlPending: false,
      outroCrawlSeen: false,
      victoryPopupSeen: false,
      mods: [],
    },
    gameId: rngUuid() as GameId,
    clock: {
      numTicks: 0,
      lastSaveTick: 0,
    },
    world: {
      party: [],
      currentLocation: {
        mapName: 'Carrina',
        x: 0,
        y: 0,
      },
      travel: defaultTravelState(),
      gathering: defaultGatheringState(),
      autoMode: defaultAutoModeState(),
      exploreRandom: {},
      caravans: {},
      commissions: {},
      towns: {},
    },
    edicts: [],
    legacyClearedEdicts: [],
    chaos: defaultChaosState(),
    materials: {},
    discoveredMaterials: {},
    collectibles: {},
    armory: [],
    regalias: { entries: [], vault: [] },
    lootFilters: defaultLootFilterSettings(),
    discoveredEquipment: {},
    discoveredCaravans: {},
    discoveredTraders: {},
    discoveredTrainers: {},
    discoveredRecipes: {},
    visitedWorldNodes: {},
    gatherNodeLevels: {},
    shrines: {},
    outposts: {},
    worldDiscoveries: {},
    discoveredMaps: {},
    clearedWorldNodes: {},
    happenings: defaultHappenings(),
    bestiary: {},
    dropPity: {},
    workers: {},
    discoveredWorkers: {},
    globalEffects: [],
    globalEffectSums: defaultGlobalEffectSums(),
    tradeskills: defaultTradeskills(),
    discoveredAstralProjectorSpells: {},
    activeAstralProjectorSpells: [],
    tutorials: {},
    regionIntros: {},
    tasks: {},
    runStats: defaultRunStats(),
  };
}

export function defaultHeroRunStats(): HeroRunStats {
  return {
    kills: 0,
    damageDealt: 0,
    damageTaken: 0,
    deaths: 0,
    healing: 0,
    crits: 0,
    statusEffectsApplied: 0,
    damageBlocked: 0,
    fights: 0,
    skillUses: {},
  };
}

export function defaultRunStats(): GameStateRunStats {
  return {
    trackedFromTick: 0,
    goldEarned: 0,
    fightsWon: 0,
    fightsLost: 0,
    itemsCrafted: 0,
    seals: {},
    sealsTrackedFromTick: 0,
    heroes: {},
  };
}

// Deliberately empty and content-free - `defaultGameState()` runs at
// module-eval time, before content is loaded. Real entries are populated
// once content is guaranteed loaded.
function defaultTradeskills(): GameStateTradeskills {
  return {};
}

export function defaultTradeskillBuilding(): TradeskillBuildingState {
  return {
    level: 1,
    xp: { current: 0, maximum: TRADESKILL_XP_START },
    queue: [],
  };
}

export function defaultChaosState(): GameStateChaos {
  return {
    collectibles: {},
    monsters: {},
    items: {},
    equipment: {},
    gathering: {},
  };
}

export function defaultHappenings(): GameStateHappenings {
  return {
    active: {},
    removed: {},
    resolved: {},
    flags: {},
    flagSlots: {},
    cooldownUntil: {},
    firstVisitDoneMaps: {},
    nextRollTick: 0,
  };
}

export function defaultTravelState(): TravelState {
  return {
    status: 'Idle',
    path: [],
    ticksIntoStep: 0,
  };
}

export function defaultGatheringState(): GatheringState {
  return {
    status: 'Idle',
    ticksIntoGather: 0,
  };
}

export function defaultLootFilterSettings(): LootFilterSettings {
  return {
    sellFromSources: {
      Combat: true,
      Crafting: true,
    },
    keepRarities: {
      Common: true,
      Uncommon: true,
      Rare: true,
      Mystical: true,
      Legendary: true,
    },
    minimumItemLevel: LOOT_FILTER_DEFAULT_MIN_ITEM_LEVEL,
    keepEquipmentTypes: Object.fromEntries(
      allEquipmentItemTypes().map((type) => [type, true]),
    ) as Record<EquipmentItemType, boolean>,
    exceptEquipment: [],
  };
}

export function defaultAutoModeState(): AutoModeState {
  return {
    enabled: false,
    clauses: [],
    waitForFullHealthBeforeCombat: false,
    waitForFullEnergyBeforeCombat: false,
    nodeFailureCounts: {},
  };
}

export function defaultStats(): StatBlock {
  return {
    Agility: 0,
    Energy: 0,
    Health: 0,
    Intelligence: 0,
    Luck: 0,
    Resistance: 0,
    Strength: 0,
    Vitality: 0,
    Spirit: 0,
    Constitution: 0,
  };
}

export function defaultWorkerStats(): WorkerStatBlock {
  return {
    capacity: 0,
    gatherSpeed: 0,
    craftSpeed: 0,
    stamina: 0,
    combatPower: 0,
    combatSpeed: 0,
  };
}

export function defaultAffinities(): ElementBlock {
  return {
    Fire: 0,
    Water: 0,
    Earth: 0,
    Air: 0,
  };
}

export function defaultResistances(): ElementResistanceBlock {
  return { ...defaultAffinities(), Physical: 0 };
}

export function defaultCombatStats(): CombatStatBlock {
  return {
    repeatActionChance: 0,
    skillStrikeAgainChance: 0,
    redirectionChance: 0,
    missChance: 0,
    debuffIgnoreChance: 0,
    damageReflectPercent: 0,
    healingIgnorePercent: 0,
    reviveChance: 0,
    stunChance: 0,
    epCostIncreasePercent: 0,
    agroValue: 0,
    coverThreshold: 0,
  };
}

export function defaultTagResistances(): StatusEffectBlock {
  return {
    Stun: 0,
    StatDown: 0,
    Accuracy: 0,
    DamageOverTime: 0,
    Poison: 0,
    Burn: 0,
    Bleed: 0,
  };
}

export function defaultGlobalEffectSums(): GlobalEffectSums {
  return {
    stats: defaultStats(),
    heroStatPercents: defaultStats(),
    enemyStatPercents: defaultStats(),
    combatStats: defaultCombatStats(),
    debuffResistanceTags: defaultTagResistances(),
    debuffResistanceFlat: 0,
    xpGainMultiplierBonus: 0,
    goldGainMultiplierBonus: 0,
    shopPriceMultiplierBonus: 0,
    traderPriceMultiplierBonus: 0,
    deathPenaltyMultiplierBonus: 0,
    levelStatMultiplierBonus: 0,
    shrineBuffsPermanent: false,
    enemyExtraSkills: 0,
    wipeEndsRun: false,
    wipeCurrencyLossPercent: 0,
    wipeMaterialPercent: 0,
    wipeMaterialSelectionPercent: 0,
    reviveInPlace: false,
    workerCraftSpeedPercent: 0,
    workerGatherSpeedPercent: 0,
    workerXpGainMultiplierBonus: 0,
    townShopNoEquipment: false,
    featuresRevealed: false,
    cursedDrops: false,
    dropExtraAffixes: 0,
    craftedExtraAffixes: 0,
    tradeskillMaterialBoost: 0,
    astralProjectorMaterialBoost: 0,
    developMaterialBoost: 0,
    craftTimeMultiplierBonus: 0,
    skillPointsPerLevel: 0,
    reclassDisabled: false,
    tradeskillsDisabled: false,
    workersDisabled: false,
    manualCombat: false,
    requireSealForDecreeAutomation: false,
    partySharesClass: false,
    jobAbilitiesStack: false,
    showRunTimer: false,
    skipRegionIntros: false,
    skipTutorials: false,
    skipStoryCrawls: false,
    chaosKeys: false,
    chaosMonsters: false,
    chaosDrops: false,
    removedWorldNodeTypes: {},
    worldNodeStartingLevels: {},
    commissionReputationBonus: 0,
    townCommissionSlotBoost: 0,
    shrineBuffDurationBonus: 0,
    shrineBuffStrengthBonus: 0,
    astralSpellDurationBonus: 0,
    astralSpellStrengthBonus: 0,
    regionGatheringDropChance: 0,
    regionGearDropChance: 0,
    regionMaterialDropChance: 0,
    combatItemDropRateBoost: 0,
    gatheringItemDropRateBoost: 0,
    gatheringItemDropAmountBoost: 0,
    gatheringItemFlatBoost: 0,
    armorySizeBoost: 0,
    tradeskillQueueSizeBoosts: {},
    offPathTravelSpeedBonus: 0,
    onPathTravelSpeedBonus: 0,
    decreeClauseCapBoost: 0,
  };
}

export function defaultMonsterTypeDamageBonus(): Record<MonsterType, number> {
  return {
    Humanoid: 0,
    Demon: 0,
    Amalgamation: 0,
    Insect: 0,
    Beast: 0,
    Spirit: 0,
    Forgetter: 0,
    Devourer: 0,
  };
}

export function defaultEquipment(): EquipmentBlock {
  return {
    Armor: undefined,
    Helmet: undefined,
    Weapon: undefined,
    Offhand: undefined,
    Ring: undefined,
    Accessory: undefined,
    Artifact: undefined,
    Ammo: undefined,
  };
}
