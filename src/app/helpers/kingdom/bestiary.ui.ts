import { dropsForRun } from '@helpers/chaos/chaos-rows';
import { monsterSkillsAtLevel } from '@helpers/combat/monster';
import { getEntry } from '@helpers/content/content';
import { rangeLabelAtLevel } from '@helpers/engine/leveled-range';
import { contentName, nodeNameText } from '@helpers/i18n/i18n-content';
import { rewardDisplayOrder } from '@helpers/item/loot';
import {
  bestiaryMonsters,
  getMonsterFoundAtNodes,
  getMonsterKillCount,
  getMonsterLevelRangeFound,
  isMonsterAnalyzed,
  isMonsterDiscovered,
  monsterAnalyzeKillsRemaining,
  monsterSourceNodeNames,
} from '@helpers/kingdom/bestiary';
import {
  isRewardDiscovered,
  rewardContentInfo,
} from '@helpers/world-node/world-node-rewards';
import {
  isWorldNodeVisible,
  worldNodeByName,
  worldNodeDisplayName,
  worldNodeDisplayNameWithRegion,
} from '@helpers/world-node/world-nodes';
import type {
  BestiaryEntry,
  BestiaryLocation,
  Combatant,
  DroppedReward,
  EncounterContent,
  EquipmentSkillContent,
  MonsterContent,
} from '@interfaces';
import { orderBy, range, sortBy, uniq } from 'es-toolkit/compat';

// Item drops roll a level-scaled quantity range; other reward types are always a flat chance for one.
export function bestiaryDropQuantityLabel(
  reward: DroppedReward,
  level: number,
): string {
  if (!('itemId' in reward)) return 'x1';

  return 'x' + rangeLabelAtLevel(reward, level);
}

// The XP a kill at this level grants, formatted as a single number, or a "min-max" range.
export function bestiaryXpLabel(
  monster: MonsterContent,
  level: number,
): string {
  return rangeLabelAtLevel(monster.xp, level);
}

export function bestiaryEntry(monster: MonsterContent): BestiaryEntry {
  const kills = getMonsterKillCount(monster.id);
  return {
    monster,
    discovered: isMonsterDiscovered(monster.id),
    analyzed: isMonsterAnalyzed(monster.id),
    analyzeKillsRemaining: monsterAnalyzeKillsRemaining(monster, kills),
    kills,
    levelRange: getMonsterLevelRangeFound(monster.id),
    foundAtNodes: getMonsterFoundAtNodes(monster.id).map(worldNodeDisplayName),
    sourceNodeNames: monsterSourceNodeNames(monster.id),
    drops: sortBy(dropsForRun(monster.drops), [rewardDisplayOrder]).map(
      (reward) => ({
        reward,
        discovered: isRewardDiscovered(reward),
      }),
    ),
  };
}

export function bestiaryMonsterSkills(
  monster: MonsterContent,
  level: number,
): EquipmentSkillContent[] {
  return monsterSkillsAtLevel(monster, level)
    .map((skill) => getEntry<EquipmentSkillContent>(skill.skillId))
    .filter((skill): skill is EquipmentSkillContent => !!skill);
}

export function bestiaryCombatantSkills(
  combatant: Combatant,
): EquipmentSkillContent[] {
  return combatant.skillIds
    .map((skillId) => getEntry<EquipmentSkillContent>(skillId))
    .filter((skill): skill is EquipmentSkillContent => !!skill);
}

function bestiarySourceNodes(entry: BestiaryEntry): EncounterContent[] {
  return entry.sourceNodeNames
    .map((name) => getEntry<EncounterContent>(name))
    .filter((node): node is EncounterContent => !!node);
}

// Every level the monster can be met at; summons spawn in no node, so they fall back to the levels actually fought.
export function bestiaryEntryLevels(entry: BestiaryEntry): number[] {
  const nodeRanges = bestiarySourceNodes(entry).map(
    ({ levelRange }) => levelRange,
  );
  const ranges =
    nodeRanges.length === 0 && entry.levelRange
      ? [entry.levelRange]
      : nodeRanges;

  return sortBy(uniq(ranges.flatMap(({ min, max }) => range(min, max + 1))));
}

function bestiaryLocation(nodeName: string): BestiaryLocation {
  const node = worldNodeByName(nodeName);
  return {
    label: worldNodeDisplayNameWithRegion(nodeName),
    node: node && isWorldNodeVisible(node) ? node : undefined,
  };
}

// Without a level, every node it spawns in.
export function bestiarySourceLocationsAtLevel(
  entry: BestiaryEntry,
  level?: number,
): BestiaryLocation[] {
  return bestiarySourceNodes(entry)
    .filter(
      ({ levelRange }) =>
        level === undefined ||
        (level >= levelRange.min && level <= levelRange.max),
    )
    .map((node) => bestiaryLocation(node.name));
}

// Undiscovered monsters are still returned so the bestiary can render them as silhouettes instead of omitting them.
export function getBestiaryEntries(): BestiaryEntry[] {
  return orderBy(
    bestiaryMonsters().map(bestiaryEntry),
    [(entry) => (entry.discovered ? 1 : 0), (entry) => entry.monster.name],
    ['desc', 'asc'],
  );
}

// Undiscovered ("???") entries never match a search - unlike the museum, bestiary search can't hint at an unkilled monster.
export function filterBestiaryEntries(
  entries: BestiaryEntry[],
  searchText: string,
): BestiaryEntry[] {
  const text = searchText.trim().toLowerCase();
  if (text === '') return entries;

  return entries.filter((entry) => {
    if (!entry.discovered) return false;

    if (contentName(entry.monster).toLowerCase().includes(text)) return true;
    if (
      entry.foundAtNodes.some((name) =>
        nodeNameText(name).toLowerCase().includes(text),
      )
    ) {
      return true;
    }

    return entry.drops.some((drop) => {
      if (!drop.discovered) return false;
      const content = rewardContentInfo(drop.reward);
      return content ? content.name.toLowerCase().includes(text) : false;
    });
  });
}
