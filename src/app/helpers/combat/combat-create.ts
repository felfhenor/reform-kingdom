import {
  combatantForgetSkills,
  combatApplyHaunted,
} from '@helpers/combat/combat-curse';
import { elementalResistanceClamp } from '@helpers/combat/combat-element';
import { combatStatsForCharacter } from '@helpers/combat/combat-stats';
import {
  combatApplyCombatStatNumberDeltaToCombatant,
  combatApplyStartingStatusEffects,
  combatApplyStatDeltaToCombatant,
} from '@helpers/combat/combat-statuseffects';
import {
  monsterInitiativeBonusPercent,
  monsterSkillsAtLevel,
  monsterStatsAtLevel,
} from '@helpers/combat/monster';
import { DEBUFF_POTENCY_PER_RANK } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import {
  defaultAffinities,
  defaultResistances,
  defaultStats,
  defaultTagResistances,
} from '@helpers/defaults';
import {
  monsterSkillsForRun,
  monsterStatsForRun,
} from '@helpers/edict/edict-stats';
import { characterDebuffPotency } from '@helpers/hero/hero-effect';
import { characterCombatSkills } from '@helpers/hero/job';
import { characterJobAbilityValue } from '@helpers/hero/job-ability';
import { skillIsUsableWithEquippedWeapons } from '@helpers/hero/skill';
import { t } from '@helpers/i18n/i18n';
import { contentNameById } from '@helpers/i18n/i18n-content';
import { equipmentCurseTotals } from '@helpers/item/curse';
import {
  characterMonsterTypeDamageTotals,
  characterTagResistances,
  equippedItemTypes,
} from '@helpers/item/equipment';
import {
  characterElementalBoons,
  characterElementalResistances,
  equipmentGearElements,
} from '@helpers/item/equipment-element';
import { equipmentSkillStatBonuses } from '@helpers/item/equipment-skill-bonus';
import { rngUuid } from '@helpers/rng';
import { globalEffectSumsState } from '@helpers/state-game';
import type {
  Character,
  Combat,
  Combatant,
  CombatId,
  CombatStat,
  DebuffPotency,
  EquipmentSkillId,
  GameStat,
  JobContent,
  MonsterContent,
  StatusEffectTag,
  TownDefenseGuardianEntry,
} from '@interfaces';
import { meanBy, partition } from 'es-toolkit/compat';

// Skills changed by skill tree oaths travel as full copies; content lookups by id would drop the changes.
function heroCombatSkills(
  character: Character,
): Pick<Combatant, 'skillIds' | 'skillRefs' | 'weaponBlockedSkills'> {
  const equippedWeaponTypes = equippedItemTypes(character.equipment);
  const [usable, blocked] = partition(
    characterCombatSkills(character),
    (skill) => skillIsUsableWithEquippedWeapons(skill, equippedWeaponTypes),
  );

  return {
    skillIds: usable
      .filter((skill) => !skill.modifiers)
      .map((skill) => skill.id),
    skillRefs: usable.filter((skill) => !!skill.modifiers),
    weaponBlockedSkills: blocked,
  };
}

// Applied once here rather than read live, so the buff holds for the whole encounter even if its timer expires mid-fight.
// Health/Energy also tops up current hp/ep (not just max), so it's felt immediately even if not at full health.
function applyActiveGainStatsEffects(combatant: Combatant): void {
  const { stats } = globalEffectSumsState();

  (Object.keys(stats) as GameStat[]).forEach((stat) => {
    const value = stats[stat];
    if (value === 0) return;

    combatApplyStatDeltaToCombatant(combatant, stat, value);

    if (stat === 'Health') combatant.hp += value;
    if (stat === 'Energy') combatant.ep += value;
  });
}

// The Astral Projector's DebuffResistance spells add a flat percent to
// every tag, on top of whatever gear already grants.
function applyActiveDebuffResistanceEffects(combatant: Combatant): void {
  const { debuffResistanceFlat } = globalEffectSumsState();
  if (debuffResistanceFlat === 0) return;

  (Object.keys(combatant.tagResistance) as StatusEffectTag[]).forEach((tag) => {
    combatant.tagResistance[tag] += debuffResistanceFlat;
  });
}

function applyActiveDebuffResistanceTagEffects(combatant: Combatant): void {
  const { debuffResistanceTags } = globalEffectSumsState();

  (Object.keys(debuffResistanceTags) as StatusEffectTag[]).forEach((tag) => {
    const value = debuffResistanceTags[tag];
    if (value === 0) return;
    combatant.tagResistance[tag] += value;
  });
}

function applyActiveGainCombatStatEffects(combatant: Combatant): void {
  const { combatStats } = globalEffectSumsState();

  (Object.keys(combatStats) as CombatStat[]).forEach((combatStat) => {
    const value = combatStats[combatStat];
    if (value === 0) return;
    combatApplyCombatStatNumberDeltaToCombatant(combatant, combatStat, value);
  });
}

function heroDebuffPotency(character: Character): DebuffPotency {
  const fromEffects = characterDebuffPotency(character);
  const ranks = characterJobAbilityValue(character, 'DebuffPotency');

  return {
    chance: fromEffects.chance + ranks * DEBUFF_POTENCY_PER_RANK.chance,
    duration: fromEffects.duration + ranks * DEBUFF_POTENCY_PER_RANK.duration,
  };
}

export function combatantFromCharacter(character: Character): Combatant {
  const job = getEntry<JobContent>(character.jobId);

  const combatant: Combatant = {
    id: character.id,
    name: character.name,
    isEnemy: false,

    targetting: [{ type: 'Random' }],
    jobId: character.jobId,

    baseStats: structuredClone(character.stats),
    statBoosts: defaultStats(),
    totalStats: structuredClone(character.stats),
    hp: character.hp,
    ep: character.ep,
    level: character.level,
    sprite: job?.sprite ?? '',
    frames: job?.frames ?? 4,

    ...(job
      ? heroCombatSkills(character)
      : { skillIds: ['Attack' as EquipmentSkillId], skillRefs: [] }),
    skillWeights: {},

    combatOrders: character.combatOrders[character.jobId] ?? [],

    combatStats: combatStatsForCharacter(character),
    monsterTypeDamageBonus: characterMonsterTypeDamageTotals(character),
    skillStatBonuses: equipmentSkillStatBonuses(character.equipment),
    debuffPotency: heroDebuffPotency(character),

    affinity: characterElementalBoons(character),
    resistance: characterElementalResistances(character),
    gearElements: equipmentGearElements(character.equipment),
    tagResistance: characterTagResistances(character),

    skillUses: {},
    statusEffects: [],
    statusEffectData: {},
    curses: equipmentCurseTotals(character.equipment),
  };

  applyActiveGainStatsEffects(combatant);
  applyActiveDebuffResistanceEffects(combatant);
  applyActiveDebuffResistanceTagEffects(combatant);
  applyActiveGainCombatStatEffects(combatant);

  return combatant;
}

export function combatantDisplayName(combatant: Combatant): string {
  const monsterName = combatant.monsterId
    ? contentNameById(combatant.monsterId)
    : undefined;
  if (!monsterName || combatant.indexLabel === undefined) return combatant.name;

  return t('combat.combatantName', {
    name: monsterName,
    level: combatant.level,
    index: combatant.indexLabel,
  });
}

// A..Z, then AA, AB, ... so long fights never run out of labels.
export function combatantIndexLabel(index: number): string {
  const letter = String.fromCharCode((index % 26) + 65);
  return index < 26
    ? letter
    : `${combatantIndexLabel(Math.floor(index / 26) - 1)}${letter}`;
}

export function combatantFromMonster(
  monster: MonsterContent,
  level: number,
  index: number,
  isEnemy = true,
  mapName?: string,
): Combatant {
  const scaled = isEnemy
    ? monsterStatsForRun(monster, level)
    : monsterStatsAtLevel(monster, level);
  // Level scaling leaves fractional pools; HP/EP stay whole like hero pools.
  const stats = {
    ...scaled,
    Health: Math.floor(scaled.Health),
    Energy: Math.floor(scaled.Energy),
  };
  const skills = isEnemy
    ? monsterSkillsForRun(monster, level, mapName)
    : monsterSkillsAtLevel(monster, level);

  return {
    id: rngUuid(),
    monsterId: monster.id,
    name: `${monster.name} Lv. ${level} [${combatantIndexLabel(index)}]`,
    indexLabel: combatantIndexLabel(index),
    isEnemy,

    targetting: monster.targetting,

    baseStats: structuredClone(stats),
    statBoosts: defaultStats(),
    totalStats: structuredClone(stats),
    hp: stats.Health,
    ep: stats.Energy,
    level,
    sprite: monster.sprite,
    frames: monster.frames,

    skillIds: skills.map((skill) => skill.skillId),
    skillRefs: [],
    skillWeights: Object.fromEntries(
      skills.map((skill) => [skill.skillId, skill.weight]),
    ),

    combatOrders: [],

    combatStats: structuredClone(monster.combatStats),

    affinity: defaultAffinities(),
    resistance: elementalResistanceClamp({
      ...defaultResistances(),
      ...monster.elementalResistances,
    }),
    tagResistance: {
      ...defaultTagResistances(),
      ...monster.debuffResistances,
    },

    skillUses: {},
    statusEffects: [],
    statusEffectData: {},
  };
}

export function combatantApplyInitiativeBonus(
  combatant: Combatant,
  heroes: Combatant[],
): void {
  if (heroes.length === 0) return;

  const percent = monsterInitiativeBonusPercent(
    combatant.level,
    meanBy(heroes, (hero) => hero.level),
  );
  if (percent === 0) return;

  const agility = (combatant.totalStats.Agility * percent) / 100;
  combatApplyStatDeltaToCombatant(combatant, 'Agility', agility);
}

export function combatantsFromTownGuardians(
  entries: TownDefenseGuardianEntry[],
  level: number,
): Combatant[] {
  const monsters = entries.flatMap((entry) => {
    const monster = getEntry<MonsterContent>(entry.monsterId);
    if (!monster) return [];

    return Array.from({ length: entry.quantity }, () => monster);
  });

  return monsters.map((monster, i) =>
    combatantFromMonster(monster, level, i, false),
  );
}

export function combatCreateForEncounter(
  party: Character[],
  monsters: MonsterContent[],
  encounterLevel: number,
  locationName = 'Unknown',
  helpers: Combatant[] = [],
  mapName?: string,
): Combat {
  const heroes: Combatant[] = party.map((character) =>
    combatantFromCharacter(character),
  );
  heroes.forEach(combatantForgetSkills);

  const guardians: Combatant[] = monsters.map((monster, i) =>
    combatantFromMonster(monster, encounterLevel, i, true, mapName),
  );
  guardians.forEach((guardian) =>
    combatantApplyInitiativeBonus(guardian, heroes),
  );

  const combat: Combat = {
    id: rngUuid() as CombatId,
    locationName,
    locationPosition: { x: 0, y: 0 },
    rounds: 0,
    heroes,
    helpers,
    guardians,
    elements: defaultAffinities(),
  };
  guardians.forEach((guardian, i) =>
    combatApplyStartingStatusEffects(combat, guardian, monsters[i]),
  );
  heroes.forEach((hero) => combatApplyHaunted(combat, hero));
  return combat;
}

// Combatants saved mid-fight predate the Physical resistance key.
export function backfillCombatResistances(combat: Combat): void {
  [...combat.heroes, ...combat.helpers, ...combat.guardians].forEach(
    (combatant) => {
      combatant.resistance = {
        ...defaultResistances(),
        ...combatant.resistance,
      };
    },
  );
}
