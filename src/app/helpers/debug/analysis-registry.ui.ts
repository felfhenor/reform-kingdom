import { runAchievementsAnalysis } from '@helpers/debug/analysis-achievements';
import { runAffixesAnalysis } from '@helpers/debug/analysis-affixes';
import { runChaosAnalysis } from '@helpers/debug/analysis-chaos';
import { runCollectibleGatesAnalysis } from '@helpers/debug/analysis-collectiblegates';
import { runCommissionRewardsAnalysis } from '@helpers/debug/analysis-commissionrewards';
import { runCommissionUsageAnalysis } from '@helpers/debug/analysis-commissionusage';
import { runCompletionRewardsAnalysis } from '@helpers/debug/analysis-completionrewards';
import { runContentGapsAnalysis } from '@helpers/debug/analysis-contentgaps';
import { runDebuffResistanceAnalysis } from '@helpers/debug/analysis-debuffresistance';
import { runExchangeNodesAnalysis } from '@helpers/debug/analysis-exchangenodes';
import { runFieldNodesAnalysis } from '@helpers/debug/analysis-fieldnodes';
import { runGatherDevelopmentLevelsAnalysis } from '@helpers/debug/analysis-gatherdevelopmentlevels';
import { runGearHomesAnalysis } from '@helpers/debug/analysis-gearhomes';
import { runHappeningsAnalysis } from '@helpers/debug/analysis-happenings';
import { runHeroStatsAnalysis } from '@helpers/debug/analysis-herostats';
import { runInfusionGapsAnalysis } from '@helpers/debug/analysis-infusiongaps';
import { runJobAbilitiesAnalysis } from '@helpers/debug/analysis-jobabilities';
import { runJobStarterAnalysis } from '@helpers/debug/analysis-jobstarter';
import { runMaterialUtilizationAnalysis } from '@helpers/debug/analysis-materialutilization';
import { runMonsterDropsAnalysis } from '@helpers/debug/analysis-monsterdrops';
import { runMonsterStatsAnalysis } from '@helpers/debug/analysis-monsterstats';
import { runNodeBackgroundsAnalysis } from '@helpers/debug/analysis-nodebackgrounds';
import { runNodeDevelopmentTimesAnalysis } from '@helpers/debug/analysis-nodedevelopmenttimes';
import { runNodeLevelsAnalysis } from '@helpers/debug/analysis-nodelevels';
import { runNodeNamesAnalysis } from '@helpers/debug/analysis-nodenames';
import { runNodeSpritesAnalysis } from '@helpers/debug/analysis-nodesprites';
import { runNodeTypesAnalysis } from '@helpers/debug/analysis-nodetypes';
import { runObtainabilityAnalysis } from '@helpers/debug/analysis-obtainability';
import { runOutpostsAnalysis } from '@helpers/debug/analysis-outposts';
import { runRecipeIngredientOrderAnalysis } from '@helpers/debug/analysis-recipeingredientorder';
import { runRecipeNamesAnalysis } from '@helpers/debug/analysis-recipenames';
import { runRecipeRewardsAnalysis } from '@helpers/debug/analysis-reciperewards';
import { runRegionsAnalysis } from '@helpers/debug/analysis-regions';
import { runRumorsAnalysis } from '@helpers/debug/analysis-rumors';
import { runShrinesAnalysis } from '@helpers/debug/analysis-shrines';
import { runSkillBonusesAnalysis } from '@helpers/debug/analysis-skillbonuses';
import { runSkillsAnalysis } from '@helpers/debug/analysis-skills';
import { runSkillTreesAnalysis } from '@helpers/debug/analysis-skilltrees';
import { runSkillTreeSpAnalysis } from '@helpers/debug/analysis-skilltreesp';
import { runSpritesAnalysis } from '@helpers/debug/analysis-sprites';
import { runTasksAnalysis } from '@helpers/debug/analysis-tasks';
import { runTeleportNodesAnalysis } from '@helpers/debug/analysis-teleportnodes';
import { runTownMaterialThresholdsAnalysis } from '@helpers/debug/analysis-townmaterialthresholds';
import { runTradeskillGapsAnalysis } from '@helpers/debug/analysis-tradeskillgaps';
import { runTradeskillXpGapsAnalysis } from '@helpers/debug/analysis-tradeskillxpgaps';
import { runTrainersAnalysis } from '@helpers/debug/analysis-trainers';
import { runWorkerReachabilityAnalysis } from '@helpers/debug/analysis-workerreachability';
import { runWorkerStaminaAnalysis } from '@helpers/debug/analysis-workerstamina';
import type { AnalysisScriptDefinition } from '@interfaces';

// Every script the `/debug` dashboard runs. `inputKeys` drives which `AnalysisInputDef`s this script
// reads and, in the dashboard, which scripts a shared input's help tooltip
// lists as supporting it. `category` drives which dashboard tab a script's
// section appears under - order here is the tab/section display order.
export const ANALYSIS_SCRIPTS: AnalysisScriptDefinition[] = [
  // --- Equipment & Items ---
  {
    id: 'contentgaps',
    title: 'Equipment Level Gaps',
    description:
      'Equipment-type coverage across the level range the game spans.',
    category: 'Equipment & Items',
    strict: false,
    inputKeys: ['gap', 'expanded', 'level'],
    run: runContentGapsAnalysis,
  },
  {
    id: 'infusiongaps',
    title: 'Infusion Gaps',
    description:
      'Infusion-material coverage per stat across the level range the game spans, plus duplicate stat blocks.',
    category: 'Equipment & Items',
    strict: false,
    inputKeys: ['gap', 'expanded', 'level'],
    run: runInfusionGapsAnalysis,
  },
  {
    id: 'debuffresistance',
    title: 'Debuff Resistance',
    description:
      'Status-effect tag families, resistance sources, and level-window coverage.',
    category: 'Equipment & Items',
    strict: false,
    inputKeys: ['gap', 'level'],
    run: runDebuffResistanceAnalysis,
  },
  {
    id: 'materialutilization',
    title: 'Material Utilization',
    description:
      'How many systems consume each material, flagging under-utilized ones.',
    category: 'Equipment & Items',
    strict: false,
    inputKeys: ['expanded', 'threshold'],
    run: runMaterialUtilizationAnalysis,
  },
  {
    id: 'obtainability',
    title: 'Obtainability',
    description:
      'Every item/collectible/equipment is obtainable or marked unobtainable.',
    category: 'Equipment & Items',
    strict: true,
    inputKeys: [],
    run: runObtainabilityAnalysis,
  },
  {
    id: 'affixes',
    title: 'Affix Reachability',
    description:
      'Every flux-only or slot/type-restricted affix can roll on at least one obtainable, reforgeable equipment item.',
    category: 'Equipment & Items',
    strict: true,
    inputKeys: [],
    run: runAffixesAnalysis,
  },
  {
    id: 'sprites',
    title: 'Sprites',
    description: 'Sprite indices are unique within each content type.',
    category: 'Equipment & Items',
    strict: true,
    inputKeys: [],
    run: runSpritesAnalysis,
  },

  // --- Tradeskills & Recipes ---
  {
    id: 'tradeskillgaps',
    title: 'Tradeskill Gaps',
    description:
      'Tradeskill levels with no newly-introduced recipe, up to the tradeskill level (defaults to the highest recipe unlock level).',
    category: 'Tradeskills & Recipes',
    strict: false,
    inputKeys: ['expanded', 'tradeskillLevel'],
    run: runTradeskillGapsAnalysis,
  },
  {
    id: 'recipeingredientorder',
    title: 'Recipe Ingredient Order',
    description:
      'Ingredient recipes unlock at or before recipes that consume them.',
    category: 'Tradeskills & Recipes',
    strict: true,
    inputKeys: [],
    run: runRecipeIngredientOrderAnalysis,
  },
  {
    id: 'recipenames',
    title: 'Recipe Names',
    description: 'Recipe names are prefixed according to their result type.',
    category: 'Tradeskills & Recipes',
    strict: true,
    inputKeys: [],
    run: runRecipeNamesAnalysis,
  },
  {
    id: 'reciperewards',
    title: 'Recipe Rewards',
    description:
      'Every recipe reward (monster drop, encounter, raid, commission) resolves to a player-obtainable recipe.',
    category: 'Tradeskills & Recipes',
    strict: true,
    inputKeys: [],
    run: runRecipeRewardsAnalysis,
  },
  {
    id: 'tradeskillxpgaps',
    title: 'Tradeskill XP Gaps',
    description:
      'Every tradeskill has an unbroken XP path to its highest level.',
    category: 'Tradeskills & Recipes',
    strict: true,
    inputKeys: [],
    run: runTradeskillXpGapsAnalysis,
  },

  // --- World & Maps ---
  {
    id: 'nodelevels',
    title: 'Node Levels',
    description:
      'Level-gated world nodes by map, flagging level-window coverage gaps.',
    category: 'World & Maps',
    strict: false,
    inputKeys: ['gap'],
    run: runNodeLevelsAnalysis,
  },
  {
    id: 'nodenames',
    title: 'Node Names',
    description: 'Every map node name is unique across all maps.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runNodeNamesAnalysis,
  },
  {
    id: 'nodetypes',
    title: 'Node Types',
    description:
      'Every map node has a known type (no blanks or typos) that matches its content.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runNodeTypesAnalysis,
  },
  {
    id: 'teleportnodes',
    title: 'Teleport Nodes',
    description: 'Teleport node tags/toTags are present, unique, and resolve.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runTeleportNodesAnalysis,
  },
  {
    id: 'completionrewards',
    title: 'Completion Rewards',
    description:
      'Every explore node resolves to an encounter with a collectible completion reward.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runCompletionRewardsAnalysis,
  },
  {
    id: 'fieldnodes',
    title: 'Field Nodes',
    description:
      'Every field node has a matching encounter, random encounter, gathering, shrine, outpost, trainer, exchange node, or collectible gate entry.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runFieldNodesAnalysis,
  },
  {
    id: 'gatherdevelopmentlevels',
    title: 'Gather Development Levels',
    description:
      'Every GatherNode level its development levels can buy (0..levels.length) has available gatherResults, and no result requires an unreachable level.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runGatherDevelopmentLevelsAnalysis,
  },
  {
    id: 'achievements',
    title: 'Achievements',
    description:
      'Every achievement names real monsters and edicts, and no run achievement asks for edicts that block each other.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runAchievementsAnalysis,
  },
  {
    id: 'shrines',
    title: 'Shrines',
    description:
      'Every shrine has at least one level, each isShrineBuff-flagged, and no globalEffectId shared across shrine levels.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runShrinesAnalysis,
  },
  {
    id: 'rumors',
    title: 'Rumors',
    description:
      'Every rumor points at a real secret, every caravan reveal sells a hidden node for gold and scrip, and every secret node has a rumor.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runRumorsAnalysis,
  },
  {
    id: 'happenings',
    title: 'Happenings',
    description:
      'Every happening has a real encounter, maps with slots and valid conditions; every slot is reachable and every slotted map has a cap.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runHappeningsAnalysis,
  },
  {
    id: 'regions',
    title: 'Regions',
    description:
      'Every region intro points at a real map that no other region claims, and every map has a region intro.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runRegionsAnalysis,
  },
  {
    id: 'nodebackgrounds',
    title: 'Node Backgrounds',
    description:
      'Every map node with content (and every node override) names a background that exists.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runNodeBackgroundsAnalysis,
  },
  {
    id: 'nodesprites',
    title: 'Node Sprites',
    description:
      'Every map node and happening sprite borrowed from another sheet is in that atlas.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runNodeSpritesAnalysis,
  },
  {
    id: 'exchangenodes',
    title: 'Exchange Nodes',
    description:
      'Every exchange node is placed once and each exchange has a valid input, output, and at least one cost.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runExchangeNodesAnalysis,
  },
  {
    id: 'collectiblegates',
    title: 'Collectible Gates',
    description:
      'Every collectible gate is placed on a map and requires only real, obtainable collectibles; warns on explore node collectibles no gate requires.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runCollectibleGatesAnalysis,
  },
  {
    id: 'chaos',
    title: 'Chaos Key Placement',
    description:
      'Every route the chaos key solver walks exists in the travel code, and the unshuffled game and a spread of Edict of Forgotten Chaos seeds can all be finished from the Kingdom.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runChaosAnalysis,
  },
  {
    id: 'outposts',
    title: 'Outposts',
    description:
      'Every outpost has exactly 4 levels (build + 3 upgrades), each with at least one cost.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runOutpostsAnalysis,
  },
  {
    id: 'nodedevelopmenttimes',
    title: 'Node Development Times',
    description:
      'Every GatherNode, Shrine and Outpost development level sets a positive developTime (ticks).',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runNodeDevelopmentTimesAnalysis,
  },
  {
    id: 'trainers',
    title: 'Trainers',
    description:
      'Every trainer is placed once, every teaching is allocated to exactly one trainer, and every teaching is satisfiable (jobs, costs, effects, collectibles, prerequisites).',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runTrainersAnalysis,
  },
  {
    id: 'tasks',
    title: 'Tasks',
    description:
      'Every task references real content, points at a node the player can find without secrets, and is not gated behind a level an earlier task has not reached.',
    category: 'World & Maps',
    strict: true,
    inputKeys: [],
    run: runTasksAnalysis,
  },
  {
    id: 'workerstamina',
    title: 'Worker Stamina',
    description:
      'One-way travel-tick cost from the Kingdom to every gather node, for worker stamina calibration.',
    category: 'World & Maps',
    strict: false,
    inputKeys: [],
    run: runWorkerStaminaAnalysis,
  },
  {
    id: 'workerreachability',
    title: 'Worker Reachability',
    description:
      'Every gather node is reachable by at least one worker, and no worker stalls before the content-wide level cap.',
    category: 'World & Maps',
    strict: false,
    inputKeys: [],
    run: runWorkerReachabilityAnalysis,
  },
  {
    id: 'gearhomes',
    title: 'Gear Home Maps',
    description:
      'Which map each crafted gear piece drops on under the region gear drop effect, and crafted gear that never drops.',
    category: 'World & Maps',
    strict: false,
    inputKeys: [],
    run: runGearHomesAnalysis,
  },

  // --- Caravans & Commissions ---
  {
    id: 'commissionusage',
    title: 'Commission Usage',
    description:
      'Every commission offer is referenced by at least one caravan.',
    category: 'Caravans & Commissions',
    strict: true,
    inputKeys: [],
    run: runCommissionUsageAnalysis,
  },
  {
    id: 'commissionrewards',
    title: 'Commission Rewards',
    description:
      'Every commission offer has the reward(s) required by whichever pool(s) reference it.',
    category: 'Caravans & Commissions',
    strict: true,
    inputKeys: [],
    run: runCommissionRewardsAnalysis,
  },
  {
    id: 'townmaterialthresholds',
    title: 'Town Material Thresholds',
    description:
      "Every item a town's assigned commissions request has a materialThresholds entry for that town, and every sellable material's sellAtQuantity is below its maxQuantity.",
    category: 'Caravans & Commissions',
    strict: true,
    inputKeys: [],
    run: runTownMaterialThresholdsAnalysis,
  },

  // --- Skills ---
  {
    id: 'skills',
    title: 'Skills',
    description:
      'Technique tagging, family/tier consistency, and that every skill is assigned to a job path, monster, equipment, or affix.',
    category: 'Skills',
    strict: true,
    inputKeys: ['expanded'],
    run: runSkillsAnalysis,
  },
  {
    id: 'jobabilities',
    title: 'Job Abilities',
    description:
      'Every job ability has a valid type, no job tree grants two abilities of one type, and every ability is granted by some tree.',
    category: 'Skills',
    strict: true,
    inputKeys: [],
    run: runJobAbilitiesAnalysis,
  },
  {
    id: 'skilltrees',
    title: 'Skill Trees',
    description:
      'Every skill tree node sits on a valid column/row/track slot, requires lower-level nodes in its own tree, grants real skills and abilities; oaths have 2 bare options, one spec oath at Lv 15 matches the spec rows, and each job has exactly the starting SP worth of default nodes covering its default Combat Orders.',
    category: 'Skills',
    strict: true,
    inputKeys: [],
    run: runSkillTreesAnalysis,
  },
  {
    id: 'skilltreesp',
    title: 'Skill Tree SP',
    description:
      "Each job tree's nodes by type, and the SP a full build of each spec costs against the SP earned by the level cap.",
    category: 'Skills',
    strict: false,
    inputKeys: [],
    run: runSkillTreeSpAnalysis,
  },
  {
    id: 'jobstarter',
    title: 'Job Starting Kit',
    description:
      "Every job's starter equipment is wearable by the job at level 1, and its default Combat Orders cast a level 1 skill at a reachable target without naming a specific hero.",
    category: 'Skills',
    strict: true,
    inputKeys: [],
    run: runJobStarterAnalysis,
  },
  {
    id: 'skillbonuses',
    title: 'Skill Stat Bonuses',
    description:
      'Gear, infusion and affix skill stat bonuses target a real, usable skill family with a non-zero value, and skill-stat affixes share one family.',
    category: 'Skills',
    strict: true,
    inputKeys: [],
    run: runSkillBonusesAnalysis,
  },

  // --- Hero Stats ---
  {
    id: 'herostats',
    title: 'Hero Stats',
    description:
      'MIN/MID/MAX hero stats and skill damage/heal estimates at a level.',
    category: 'Hero Stats',
    strict: false,
    inputKeys: ['level', 'classFilter'],
    run: runHeroStatsAnalysis,
  },

  // --- Monster Stats ---
  {
    id: 'monsterstats',
    title: 'Monster Stats',
    description: 'Monster stat blocks at a given level.',
    category: 'Monster Stats',
    strict: false,
    inputKeys: ['level', 'monsterFilter'],
    run: runMonsterStatsAnalysis,
  },
  {
    id: 'monsterdrops',
    title: 'Monster Drops',
    description:
      'Monster drops with a 0% chance (including an omitted chance).',
    category: 'Monster Stats',
    strict: true,
    inputKeys: [],
    run: runMonsterDropsAnalysis,
  },
];
