import { combatantIsDead } from '@helpers/combat/combat-combatant-hp';
import {
  elementPool,
  elementPoolCanPay,
} from '@helpers/combat/combat-element-pool';
import { combatantSkillOnCooldown } from '@helpers/combat/combat-skill-cooldown';
import { combatantSkillCharging } from '@helpers/combat/combat-skill-delay';
import {
  combatCombatantCombatStatSucceedsChance,
  combatCombatantSkillEpCost,
} from '@helpers/combat/combat-stats';
import { combatantHasActiveStatusEffect } from '@helpers/combat/combat-statuseffects';
import { combatantHasLivingSummon } from '@helpers/combat/combat-summon';
import { getEntry } from '@helpers/content/content';
import {
  skillElementCosts,
  skillTechniqueNumTargets,
  skillUses,
} from '@helpers/hero/skill';
import { skillOwnTechniques } from '@helpers/hero/skill-modifier';
import { rngShuffle } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import type {
  Combat,
  Combatant,
  CombatantTargettingType,
  CombatTargetModeContext,
  EquipmentSkill,
  EquipmentSkillContent,
  EquipmentSkillContentTechnique,
  EquipmentSkillTargetBehavior,
  EquipmentSkillTargetBehaviorData,
  EquipmentSkillTargetType,
  TargettingPriorityEntry,
} from '@interfaces';
import { intersection, partition, sortBy, union } from 'es-toolkit/compat';

export function combatantSkills(combatant: Combatant): EquipmentSkill[] {
  return [
    ...combatant.skillIds.map((s) => getEntry<EquipmentSkill>(s)!),
    ...combatant.skillRefs,
  ];
}

export function combatAvailableSkillsForCombatant(
  combat: Combat,
  combatant: Combatant,
): EquipmentSkill[] {
  const pool = elementPool(combat);
  return combatantSkills(combatant).filter(
    (skill) =>
      (skill.usesPerCombat === -1 ||
        (combatant.skillUses[skill.id] ?? 0) < skillUses(skill)) &&
      combatant.ep >= combatCombatantSkillEpCost(combatant, skill) &&
      elementPoolCanPay(pool, skillElementCosts(skill)) &&
      !combatantSkillOnCooldown(combatant, skill) &&
      !combatantSkillCharging(combatant, skill),
  );
}

function combatSideHasLivingStatusEffect(
  combat: Combat,
  combatant: Combatant,
  statusEffectId: string,
): boolean {
  return [...combat.heroes, ...combat.helpers, ...combat.guardians].some(
    (other) =>
      other.isEnemy === combatant.isEnemy &&
      !combatantIsDead(other) &&
      combatantHasActiveStatusEffect(other, statusEffectId),
  );
}

function filterCombatantTargetListForSkillTechniqueBehavior(
  combat: Combat,
  combatants: Combatant[],
  behaviorData: EquipmentSkillTargetBehaviorData,
): Combatant[] {
  const behaviors: Record<
    EquipmentSkillTargetBehavior,
    (c: Combatant[]) => Combatant[]
  > = {
    Always: (list) => list,
    ZeroHealth: (list) => list.filter((c) => c.hp <= 0),
    NotMaxHealth: (list) => list.filter((c) => c.hp < c.totalStats.Health),
    ZeroEnergy: (list) => list.filter((c) => c.ep <= 0),
    NotZeroHealth: (list) => list.filter((c) => c.hp > 0),
    NotZeroEnergy: (list) => list.filter((c) => c.ep > 0),
    NotMaxEnergy: (list) => list.filter((c) => c.ep < c.totalStats.Energy),
    IfStatusEffect: (list) =>
      list.filter((c) =>
        combatantHasActiveStatusEffect(c, behaviorData.statusEffectId ?? ''),
      ),
    IfNotStatusEffect: (list) =>
      list.filter(
        (c) =>
          !combatantHasActiveStatusEffect(c, behaviorData.statusEffectId ?? ''),
      ),
    IfNoSideStatusEffect: (list) =>
      list.filter(
        (c) =>
          !combatSideHasLivingStatusEffect(
            combat,
            c,
            behaviorData.statusEffectId ?? '',
          ),
      ),
    IfNoSummon: (list) =>
      list.filter((c) => !combatantHasLivingSummon(combat, c)),
    IfNoShield: (list) => list.filter((c) => (c.shield ?? 0) <= 0),
    PreferHeroes: (list) => list,
  };

  if (!behaviors[behaviorData.behavior])
    throw new Error(`Invalid target behavior: ${behaviorData.behavior}`);

  return behaviors[behaviorData.behavior](combatants);
}

function filterCombatantTargetListForSkillTechnique(
  combat: Combat,
  combatants: Combatant[],
  technique: EquipmentSkillContentTechnique,
): Combatant[] {
  return intersection(
    ...technique.targetBehaviors.map((b) =>
      filterCombatantTargetListForSkillTechniqueBehavior(combat, combatants, b),
    ),
  );
}

function getBaseCombatantTargetListForSkillTechnique(
  combat: Combat,
  combatant: Combatant,
  skill: EquipmentSkill,
  technique: EquipmentSkillContentTechnique,
  redirected: boolean,
): Combatant[] {
  const heroSide = [...combat.heroes, ...combat.helpers];
  const myType = combatant.isEnemy ? 'guardian' : 'hero';
  let allies = myType === 'guardian' ? combat.guardians : heroSide;
  let enemies = myType === 'guardian' ? heroSide : combat.guardians;

  if (redirected) {
    [allies, enemies] = [enemies, allies];
  }

  const targetTypes: Record<EquipmentSkillTargetType, Combatant[]> = {
    All: [...allies, ...enemies],
    Enemies: enemies,
    Allies: allies,
    Self: [combatant],
  };

  if (!targetTypes[technique.targetType])
    throw new Error(`Invalid target type: ${technique.targetType}`);

  return targetTypes[technique.targetType];
}

export function combatGetPossibleCombatantTargetsForSkillTechnique(
  combat: Combat,
  combatant: Combatant,
  skill: EquipmentSkillContent,
  tech: EquipmentSkillContentTechnique,
  redirected: boolean,
): Combatant[] {
  const baseList = getBaseCombatantTargetListForSkillTechnique(
    combat,
    combatant,
    skill,
    tech,
    redirected,
  );
  return filterCombatantTargetListForSkillTechnique(combat, baseList, tech);
}

export function combatGetPossibleCombatantTargetsForSkill(
  combat: Combat,
  combatant: Combatant,
  skill: EquipmentSkillContent,
): Combatant[] {
  // Only its own hits: an echo always has someone to land on, which would keep a spent skill (an active Taunt) castable.
  return union(
    skillOwnTechniques(skill).flatMap((t) =>
      combatGetPossibleCombatantTargetsForSkillTechnique(
        combat,
        combatant,
        skill,
        t,
        combatCombatantCombatStatSucceedsChance(combatant, 'redirectionChance'),
      ),
    ),
  );
}

// Agro only steers the other side's picks, so heals and buffs ignore it.
function combatantIsFoeOf(
  combatant: Combatant,
  context?: CombatTargetModeContext,
): boolean {
  return !!context && combatant.isEnemy !== context.combatant.isEnemy;
}

function combatantTauntsFor(
  combatant: Combatant,
  context?: CombatTargetModeContext,
): boolean {
  return (
    combatant.combatStats.agroValue > 0 && combatantIsFoeOf(combatant, context)
  );
}

// Negative agro hides a combatant, so it's only picked once no one else is.
function combatantHiddenFrom(
  combatant: Combatant,
  context?: CombatTargetModeContext,
): boolean {
  return (
    combatant.combatStats.agroValue < 0 && combatantIsFoeOf(combatant, context)
  );
}

export function combatGetTargetsFromListBasedOnType(
  combatants: Combatant[],
  type: CombatantTargettingType,
  select: number,
  context?: CombatTargetModeContext,
): Combatant[] {
  const [taunters, others] = partition(combatants, (c) =>
    combatantTauntsFor(c, context),
  );
  const targetsWithAgro = sortBy(taunters, (c) => -c.combatStats.agroValue);
  const [targetsHidden, targetsWithoutAgro] = partition(others, (c) =>
    combatantHiddenFrom(c, context),
  );

  // intersection() keeps the matches' most-relevant-first order while dropping any no longer in the pool.
  const matchesIn = (pool: Combatant[]) =>
    intersection(context?.matchingCombatants ?? [], pool);

  // Taking the whole pool keeps its order, so skills that hit everyone resolve in list order.
  const randomFrom = (pool: Combatant[], count: number) =>
    count >= pool.length
      ? pool
      : rngShuffle(pool, rngRun('combat')).slice(0, Math.max(0, count));

  const targettingActions: Record<CombatantTargettingType, () => Combatant[]> =
    {
      Random: () =>
        [
          ...targetsWithAgro,
          ...randomFrom(targetsWithoutAgro, select - targetsWithAgro.length),
          ...randomFrom(targetsHidden, select),
        ].slice(0, select),
      Strongest: () =>
        [
          ...targetsWithAgro,
          ...sortBy(targetsWithoutAgro, (c) => -c.hp).slice(
            0,
            Math.max(0, select - targetsWithAgro.length),
          ),
          ...sortBy(targetsHidden, (c) => -c.hp),
        ].slice(0, select),
      Weakest: () =>
        [
          ...targetsWithAgro,
          ...sortBy(targetsWithoutAgro, (c) => c.hp).slice(
            0,
            Math.max(0, select - targetsWithAgro.length),
          ),
          ...sortBy(targetsHidden, (c) => c.hp),
        ].slice(0, select),
      Self: () => combatants.filter((c) => c === context?.combatant),
      SpecificHero: () =>
        combatants.filter((c) => c.id === context?.targetCharacterId),
      MatchingAllies: () => matchesIn(combatants).slice(0, select),
      MatchingEnemies: () =>
        [
          ...targetsWithAgro,
          ...matchesIn(targetsWithoutAgro),
          ...matchesIn(targetsHidden),
        ].slice(0, select),
    };

  return targettingActions[type]();
}

// Tries each priority entry in order, narrowing to entry.jobId (if set) before entry.type
// picks from the narrowed pool - e.g. Weakest + jobId: Healer targets the weakest healer.
// Returns the first entry's non-empty result; one that only found hidden combatants waits until no entry finds anyone else.
export function combatGetTargetsFromPriorityList(
  combatants: Combatant[],
  priority: TargettingPriorityEntry[],
  select: number,
  context: CombatTargetModeContext,
): Combatant[] {
  let hiddenOnly: Combatant[] = [];

  for (const entry of priority) {
    const pool = entry.jobId
      ? combatants.filter((c) => c.jobId === entry.jobId)
      : combatants;
    const targets = combatGetTargetsFromListBasedOnType(
      pool,
      entry.type,
      select,
      context,
    );
    if (targets.some((c) => !combatantHiddenFrom(c, context))) return targets;
    if (hiddenOnly.length === 0) hiddenOnly = targets;
  }

  return hiddenOnly;
}

// PreferHeroes only reorders: summons and town helpers get the slots heroes can't fill.
export function combatGetTargetsForTechnique(
  combat: Combat,
  combatants: Combatant[],
  technique: EquipmentSkillContentTechnique,
  priority: TargettingPriorityEntry[],
  select: number,
  context: CombatTargetModeContext,
): Combatant[] {
  if (!technique.targetBehaviors.some((b) => b.behavior === 'PreferHeroes')) {
    return combatGetTargetsFromPriorityList(
      combatants,
      priority,
      select,
      context,
    );
  }

  const [heroes, others] = partition(combatants, (c) =>
    combat.heroes.includes(c),
  );

  // Hero-first per entry, so an entry that only matches a summon still falls through like it would without PreferHeroes.
  for (const entry of priority) {
    const pick = (pool: Combatant[], count: number) =>
      combatGetTargetsFromPriorityList(pool, [entry], count, context);
    const picked = pick(heroes, select);
    const targets =
      picked.length >= select
        ? picked
        : [...picked, ...pick(others, select - picked.length)];
    if (targets.length > 0) return targets;
  }

  return [];
}

// Lets a combat order clause fall through instead of wasting the turn on zero targets.
// Checks the unconfused pool: confusion is rolled at cast time, which drops the override instead.
export function combatSkillHasValidTargetsForMode(
  combat: Combat,
  combatant: Combatant,
  skill: EquipmentSkillContent,
  mode: CombatantTargettingType,
  context: CombatTargetModeContext,
): boolean {
  return skillOwnTechniques(skill).some((tech) => {
    const baseList = combatGetPossibleCombatantTargetsForSkillTechnique(
      combat,
      combatant,
      skill,
      tech,
      false,
    );
    return (
      combatGetTargetsFromListBasedOnType(
        baseList,
        mode,
        skillTechniqueNumTargets(skill, tech),
        context,
      ).length > 0
    );
  });
}
