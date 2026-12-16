import { signal } from '@angular/core';
import { combatantIsDead } from '@helpers/combat/combat-combatant-hp';
import { combatantHealthBar } from '@helpers/combat/combat-combatant-hp.ui';
import { combatantDisplayName } from '@helpers/combat/combat-create';
import { skillElementVerdict } from '@helpers/combat/combat-element-verdict';
import {
  combatAutomationAllowedAt,
  combatIsManualFor,
  combatManualAwaitingOrders,
  combatManualSkillUsable,
} from '@helpers/combat/combat-manual';
import { combatantSkillOnCooldown } from '@helpers/combat/combat-skill-cooldown';
import { combatantSkillCharging } from '@helpers/combat/combat-skill-delay';
import { combatantChargingSkillPreviews } from '@helpers/combat/combat-skill-delay.ui';
import { combatCombatantSkillEpCost } from '@helpers/combat/combat-stats';
import { combatantStatusEffectPreviews } from '@helpers/combat/combat-statuseffects.ui';
import {
  combatantSkills,
  combatGetPossibleCombatantTargetsForSkillTechnique,
} from '@helpers/combat/combat-targetting';
import {
  combatRoundQueue,
  combatTurnCombatant,
  orderCombatantsByAgility,
} from '@helpers/combat/combat-turn-queue';
import { getEntry } from '@helpers/content/content';
import { analyticsSendDesignEvent } from '@helpers/engine/analytics';
import { happeningForcedAtSlot } from '@helpers/happening/happening-slot';
import { skillTechniqueNumTargets } from '@helpers/hero/skill';
import { skillOwnTechniques } from '@helpers/hero/skill-modifier';
import { skillRequiredWeaponTypesLabel } from '@helpers/hero/skill-preview';
import { t } from '@helpers/i18n/i18n';
import {
  contentName,
  contentShorthand,
  nodeNameText,
} from '@helpers/i18n/i18n-content';
import { isMonsterAnalyzed } from '@helpers/kingdom/bestiary';
import { regionForMap, regionProseName } from '@helpers/lore/region-intro';
import { updateGamestate, worldCombatState } from '@helpers/state-game';
import { worldNodeEncounter } from '@helpers/world-node/world-nodes';
import type {
  Combat,
  Combatant,
  CombatLogIcon,
  CombatManualAction,
  CombatManualSkillOption,
  CombatManualTurnSlot,
  CombatTurn,
  ElementVerdict,
  EncounterContent,
  EncounterRandomContent,
  EquipmentSkill,
  EquipmentSkillContentTechnique,
  JobContent,
  MonsterContent,
  MonsterId,
  StatusCardBar,
  StatusCardEntry,
  WorldNodeEntry,
} from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

// Held open after a manual fight ends, so its rewards can be read before closing.
export const combatManualOverlayOpen = signal(false);

export function combatManualOverlayVisible(): boolean {
  const combat = worldCombatState();
  return (!!combat && combatIsManualFor(combat)) || combatManualOverlayOpen();
}

export function combatAutomationLockedReason(
  mapName: string,
): string | undefined {
  if (combatAutomationAllowedAt(mapName)) return undefined;
  const region = regionForMap(mapName);
  const boss = getEntry<EncounterContent>(region?.seal.sealEncounterId ?? '');
  return t('combat.sealFirst', {
    region: region ? regionProseName(region) : '',
    boss: boss ? contentName(boss) : '',
  });
}

export function combatAutomationNodeLockedReason(
  entry: WorldNodeEntry,
): string | undefined {
  return worldNodeEncounter(entry)?.manualCombat
    ? t('combat.manualOnly')
    : combatAutomationLockedReason(entry.mapName);
}

export function combatManualTitle(combat: Combat): string {
  const fights = (
    getEntry<EncounterContent>(combat.encounterId ?? '') ??
    getEntry<EncounterRandomContent>(combat.encounterRandomId ?? '')
  )?.fights.length;
  const location = nodeNameText(combat.locationName);
  return fights && combat.fightIndex !== undefined
    ? t('combat.manualTitle', {
        location,
        fight: combat.fightIndex + 1,
        fights,
      })
    : location;
}

export function combatantIcon(c: Combatant): CombatLogIcon {
  if (c.monsterId) return { spritesheet: 'monster', sprite: c.sprite ?? '' };
  return {
    spritesheet: 'job',
    sprite: getEntry<JobContent>(c.jobId ?? '')?.sprite ?? '',
  };
}

// Pools can carry fractions from scaling; the cards show them floored.
function floorPool(value: number): number {
  return value > 0 ? Math.max(1, Math.floor(value)) : 0;
}

function combatManualBars(c: Combatant): StatusCardBar[] {
  const hp = combatantHealthBar(
    floorPool(c.hp),
    floorPool(c.totalStats.Health),
    c.shield,
  );
  if (c.monsterId) return [hp];
  const ep = floorPool(c.ep);
  return [
    hp,
    { variant: 'ep', current: ep, max: floorPool(c.totalStats.Energy) },
  ];
}

export function combatManualStatusCard(c: Combatant): StatusCardEntry {
  const job = getEntry<JobContent>(c.jobId ?? '');
  const icon = combatantIcon(c);
  return {
    combatantId: c.id,
    name: combatantDisplayName(c),
    monster: c.monsterId ? getEntry<MonsterContent>(c.monsterId) : undefined,
    level: c.monsterId ? c.level : undefined,
    combatant: c.monsterId ? c : undefined,
    subtitleLevel: c.monsterId ? undefined : c.level,
    subtitleLabel: job ? contentShorthand(job) : undefined,
    spritesheet: icon.spritesheet,
    spriteAssetName: icon.sprite,
    spriteFrames: c.monsterId ? c.frames : (job?.frames ?? 4),
    isDead: c.hp <= 0,
    bars: combatManualBars(c),
    statusEffects: combatantStatusEffectPreviews(c),
    chargingSkills: combatantChargingSkillPreviews(c),
  };
}

// Only foes the party has analyzed reveal how an element lands on them.
export function combatManualElementVerdict(
  hero: Combatant,
  target: Combatant,
  skill: EquipmentSkill,
): ElementVerdict | undefined {
  if (!isFoeOf(hero, target) || !target.monsterId) return undefined;
  if (!isMonsterAnalyzed(target.monsterId as MonsterId)) return undefined;
  return skillElementVerdict(hero, target, skill);
}

function isFoeOf(hero: Combatant, c: Combatant): boolean {
  return c.isEnemy !== hero.isEnemy;
}

function foeTaunters(hero: Combatant, pool: Combatant[]): Combatant[] {
  return sortBy(
    pool.filter((c) => isFoeOf(hero, c) && c.combatStats.agroValue > 0),
    (c) => -c.combatStats.agroValue,
  );
}

// Mirrors the engine: taunters always come first, PreferHeroes fills from heroes, Vanished foes come last.
function combatManualPrimaryPool(
  combat: Combat,
  hero: Combatant,
  tech: EquipmentSkillContentTechnique,
  pool: Combatant[],
  numTargets: number,
): Combatant[] {
  const taunters = foeTaunters(hero, pool);
  if (taunters.length > 0) return taunters.slice(0, numTargets);

  const heroes = pool.filter((c) => combat.heroes.includes(c));
  const prefersHeroes = tech.targetBehaviors.some(
    (b) => b.behavior === 'PreferHeroes',
  );
  const preferred = prefersHeroes && heroes.length > 0 ? heroes : pool;
  const visible = preferred.filter(
    (c) => !(isFoeOf(hero, c) && c.combatStats.agroValue < 0),
  );
  return visible.length > 0 ? visible : preferred;
}

function unconfusedPool(
  combat: Combat,
  hero: Combatant,
  skill: EquipmentSkill,
  tech: EquipmentSkillContentTechnique,
): Combatant[] {
  return combatGetPossibleCombatantTargetsForSkillTechnique(
    combat,
    hero,
    skill,
    tech,
    false,
  );
}

// Empty when no technique has a real choice (self, all-target, one candidate).
function combatManualTargets(
  combat: Combat,
  hero: Combatant,
  skill: EquipmentSkill,
): Combatant[] {
  // A delayed skill can't keep a chosen target until it fires.
  if (skill.delay > 0) return [];
  for (const tech of skillOwnTechniques(skill)) {
    const n = skillTechniqueNumTargets(skill, tech);
    const base = unconfusedPool(combat, hero, skill, tech);
    const primary = combatManualPrimaryPool(combat, hero, tech, base, n);
    if (primary.length > n) return primary;
  }
  return [];
}

// Who a skill without a target choice hits; "auto" flags a pool no bigger than the skill's reach.
function combatManualAutoTargetLabel(
  combat: Combat,
  hero: Combatant,
  skill: EquipmentSkill,
): string {
  const tech = skillOwnTechniques(skill)[0];
  if (!tech || tech.targetType === 'Self') return t('combatManual.self');
  if (skill.delay > 0) return t('combatManual.pickedWhenItFires');

  const base = unconfusedPool(combat, hero, skill, tech);
  const taunter = foeTaunters(hero, base)[0];
  if (taunter)
    return t('combatManual.taunting', { name: combatantDisplayName(taunter) });
  if (base.length === 1)
    return t('combatManual.auto', { name: combatantDisplayName(base[0]) });

  const group =
    tech.targetType === 'Allies'
      ? t('combatManual.party')
      : tech.targetType === 'Enemies'
        ? t('combatManual.allEnemies')
        : t('combatManual.everyone');
  return base.length < skillTechniqueNumTargets(skill, tech)
    ? t('combatManual.auto', { name: group })
    : group;
}

function combatManualDisabledReason(
  combat: Combat,
  hero: Combatant,
  skill: EquipmentSkill,
): string | undefined {
  if (combatManualSkillUsable(combat, hero, skill)) return undefined;
  if (hero.ep < combatCombatantSkillEpCost(hero, skill))
    return t('combatManual.notEnoughEp');
  if (combatantSkillOnCooldown(hero, skill))
    return t('combatManual.coolingDown');
  if (combatantSkillCharging(hero, skill)) return t('combatManual.charging');
  const hasTargets = skillOwnTechniques(skill).some(
    (tech) => unconfusedPool(combat, hero, skill, tech).length > 0,
  );
  return hasTargets
    ? t('combatManual.unavailable')
    : t('combatManual.noValidTargets');
}

export function combatManualSkillOptions(
  combat: Combat,
  hero: Combatant,
): CombatManualSkillOption[] {
  return [
    ...combatManualUsableOptions(combat, hero),
    ...combatManualWeaponBlockedOptions(hero),
  ];
}

function combatManualUsableOptions(
  combat: Combat,
  hero: Combatant,
): CombatManualSkillOption[] {
  return combatantSkills(hero).map((skill) => {
    const tech = skillOwnTechniques(skill)[0];
    return {
      skill,
      targets: combatManualTargets(combat, hero, skill),
      autoTargetLabel: combatManualAutoTargetLabel(combat, hero, skill),
      epCost: combatCombatantSkillEpCost(hero, skill),
      targetCount:
        !tech || tech.targetType === 'Self'
          ? undefined
          : skillTechniqueNumTargets(skill, tech),
      disabledReason: combatManualDisabledReason(combat, hero, skill),
    };
  });
}

function combatManualWeaponBlockedOptions(
  hero: Combatant,
): CombatManualSkillOption[] {
  return (hero.weaponBlockedSkills ?? []).map((skill) => ({
    skill,
    targets: [],
    autoTargetLabel: '',
    epCost: combatCombatantSkillEpCost(hero, skill),
    disabledReason: t('combatManual.needsWeapon', {
      weapons: skillRequiredWeaponTypesLabel(skill),
    }),
  }));
}

// Whose turn it is; input planned on an earlier turn is dropped.
export function combatManualTurnKey(combat: Combat): string {
  const turn = combat.turnQueue?.[0];
  return [
    combat.id,
    combat.rounds,
    !!combat.ambushedBy,
    combat.turnQueue?.length ?? 0,
    turn?.combatantId,
    !!turn?.bonus,
  ].join('|');
}

export function combatManualActiveHero(combat: Combat): Combatant | undefined {
  const turn = combat.turnQueue?.[0];
  return turn && combatManualAwaitingOrders(combat)
    ? combatTurnCombatant(combat, turn)
    : undefined;
}

// Only lands on the turn it was planned for, so a late double-click can't order the next one.
export function combatManualApply(
  combat: Combat,
  planned: Combat,
  action?: CombatManualAction,
  flee = false,
): void {
  if (
    !combatManualAwaitingOrders(combat) ||
    combatManualTurnKey(combat) !== combatManualTurnKey(planned)
  ) {
    return;
  }
  combat.manualAction = action;
  if (flee) combat.manualFlee = true;
}

export function combatManualCanFlee(combat: Combat): boolean {
  return !happeningForcedAtSlot(combat.locationName);
}

export function combatManualConfirm(
  planned: Combat,
  action?: CombatManualAction,
  flee = false,
): void {
  if (flee && !combatManualCanFlee(planned)) return;
  updateGamestate((state) => {
    const combat = state.world.combat;
    if (combat) combatManualApply(combat, planned, action, flee);
    return state;
  });
  analyticsSendDesignEvent(
    flee ? 'Combat:Manual:Flee' : 'Combat:Manual:Confirm',
  );
}

export function combatManualFlee(planned: Combat): void {
  combatManualConfirm(planned, undefined, true);
}

function combatManualTurnSlots(
  combat: Combat,
  turns: CombatTurn[],
  round: string,
): CombatManualTurnSlot[] {
  return turns.flatMap((turn) => {
    const c = combatTurnCombatant(combat, turn);
    if (!c || combatantIsDead(c)) return [];
    return [
      {
        kind: 'turn',
        key: `${round}:${c.id}${turn.bonus ? ':bonus' : ''}`,
        id: c.id,
        name: combatantDisplayName(c),
        isEnemy: c.isEnemy,
        icon: combatantIcon(c),
      },
    ];
  });
}

// This round's remaining turns, then a guess at the next; keys hold steady as the next round becomes this one.
export function combatManualTurnOrder(combat: Combat): CombatManualTurnSlot[] {
  const nextRound = combat.ambushedBy ? combat.rounds : combat.rounds + 1;
  const next = orderCombatantsByAgility(combat).map((c) => ({
    combatantId: c.id,
  }));
  return [
    ...combatManualTurnSlots(
      combat,
      combat.turnQueue ?? combatRoundQueue(combat),
      combat.ambushedBy ? 'ambush' : `${combat.rounds}`,
    ),
    { kind: 'divider', key: `divider:${nextRound}`, round: nextRound + 1 },
    ...combatManualTurnSlots(combat, next, `${nextRound}`),
  ];
}

export function combatManualAction(
  option: CombatManualSkillOption,
  target?: Combatant,
): CombatManualAction {
  return { skillId: option.skill.id, targetId: target?.id };
}

// Reuses the hero's last skill; a target that's gone falls back to the first valid one.
export function combatManualRepeatAction(
  combat: Combat,
  hero: Combatant,
  previous: CombatManualAction,
): CombatManualAction | undefined {
  const option = combatManualSkillOptions(combat, hero).find(
    (o) => o.skill.id === previous.skillId && !o.disabledReason,
  );
  if (!option) return undefined;
  const target =
    option.targets.find((c) => c.id === previous.targetId) ?? option.targets[0];
  return combatManualAction(option, target);
}
