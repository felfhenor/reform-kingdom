import { CHARACTER_MAX_LEVEL } from '@helpers/config';
import { VALID_MONSTER_TYPES } from '@helpers/content/ensure-helpers-constants';
import {
  ensureArray,
  ensureEnumArray,
} from '@helpers/content/ensure-helpers-core';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import {
  ensureCombatStats,
  ensureResistanceBlock,
  ensureStats,
  ensureTagResistances,
} from '@helpers/content/ensure-helpers-stats';
import type {
  EquipmentSkillId,
  MonsterContent,
  MonsterId,
  MonsterSkill,
  MonsterStartingStatusEffect,
  StatusEffectId,
  TargettingPriorityEntry,
} from '@interfaces';

export function ensureMonsterSkill(
  skill: Partial<MonsterSkill> = {},
): MonsterSkill {
  return {
    skillId: skill.skillId ?? ('UNKNOWN' as EquipmentSkillId),
    weight: skill.weight ?? 1,
    minLevel: skill.minLevel ?? 0,
    maxLevel: skill.maxLevel ?? CHARACTER_MAX_LEVEL,
  };
}

function ensureMonsterStartingStatusEffect(
  effect: Partial<MonsterStartingStatusEffect> = {},
): MonsterStartingStatusEffect {
  return {
    statusEffectId: effect.statusEffectId ?? ('UNKNOWN' as StatusEffectId),
    duration: effect.duration ?? 1,
  };
}

function ensureTargettingPriorityEntry(
  entry: Partial<TargettingPriorityEntry> = {},
): TargettingPriorityEntry {
  return {
    type: entry.type ?? 'Random',
    jobId: entry.jobId,
  };
}

export function ensureMonster(
  monster: Partial<MonsterContent>,
): Required<MonsterContent> {
  return {
    id: monster.id ?? ('UNKNOWN' as MonsterId),
    name: monster.name ?? 'UNKNOWN',
    __type: 'monster',
    postFel: monster.postFel ?? false,
    description: monster.description ?? 'UNKNOWN',
    sprite: monster.sprite ?? 'UNKNOWN',
    frames: monster.frames ?? 4,
    baseStats: ensureStats(monster.baseStats),
    statsPerLevel: ensureStats(monster.statsPerLevel),
    combatStats: ensureCombatStats(monster.combatStats),
    // A trailing unqualified Random is always appended, so a priority list can never resolve
    // zero targets and waste the monster's turn - content never needs to author its own catch-all.
    targetting: [
      ...ensureArray(monster.targetting, ensureTargettingPriorityEntry),
      { type: 'Random' },
    ],
    rarity: monster.rarity ?? 'Common',
    xp: monster.xp ?? { min: 0, max: 0 },
    drops: ensureArray(monster.drops, ensureDroppedReward),
    skills: ensureArray(monster.skills, ensureMonsterSkill),
    startingStatusEffects: ensureArray(
      monster.startingStatusEffects,
      ensureMonsterStartingStatusEffect,
    ),
    types: ensureEnumArray(monster.types, VALID_MONSTER_TYPES),
    elementalResistances: ensureResistanceBlock(monster.elementalResistances),
    debuffResistances: ensureTagResistances(monster.debuffResistances),
  };
}
