import {
  combatantIsDead,
  combatCombatantTakeDamage,
} from '@helpers/combat/combat-combatant-hp';
import { combatApplyBacklash } from '@helpers/combat/combat-curse';
import { combatCheckIfOver, isCombatOver } from '@helpers/combat/combat-end';
import { combatantRegenEp } from '@helpers/combat/combat-ep-regen';
import {
  beginCombatLogCommits,
  combatantMessageToken,
  combatMessageLog,
  endCombatLogCommits,
} from '@helpers/combat/combat-log';
import {
  combatantTakesOrders,
  combatIsManualFor,
  combatManualAwaitingOrders,
  combatManualEscaped,
  combatManualNeedsOrders,
  combatManualPick,
  combatRevivePending,
} from '@helpers/combat/combat-manual';
import { pickSkillFromCombatOrders } from '@helpers/combat/combat-order-evaluation';
import { combatantTickSkillCooldowns } from '@helpers/combat/combat-skill-cooldown';
import { combatantQueueDelayedSkill } from '@helpers/combat/combat-skill-delay';
import { combatantPaySkillCast } from '@helpers/combat/combat-skill-elements';
import { combatantSkillCastEventEmit } from '@helpers/combat/combat-skill-events';
import { combatantPickSkill } from '@helpers/combat/combat-skill-pick';
import {
  combatantFireDelayedSkills,
  combatantUseSkill,
} from '@helpers/combat/combat-skill-use';
import {
  combatCombatantCombatStatSucceedsChance,
  combatCombatantSkillEpCost,
} from '@helpers/combat/combat-stats';
import {
  combatCanTakeTurn,
  combatExpireCombatantStatusEffects,
  combatTickCombatantStatusEffects,
  combatUnapplyAllStatusEffects,
} from '@helpers/combat/combat-statuseffects';
import {
  combatAvailableSkillsForCombatant,
  combatGetPossibleCombatantTargetsForSkill,
} from '@helpers/combat/combat-targetting';
import {
  combatRoundQueue,
  combatTurnCombatant,
} from '@helpers/combat/combat-turn-queue';
import { syncPartyHpFromCombat } from '@helpers/hero/character-progress';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { rngSucceedsChance } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import {
  runStatsCombatBegin,
  runStatsCombatFlush,
  runStatsRecordSkillUse,
} from '@helpers/run-stats/run-stats-combat';
import {
  gamestateFreezeSubtree,
  updateGamestate,
  worldCombatState,
} from '@helpers/state-game';
import type {
  Combat,
  Combatant,
  CombatQueuedTurnOutcome,
  CombatTurn,
  CombatTurnStart,
  EquipmentSkill,
} from '@interfaces';
import { clamp } from 'es-toolkit/compat';

type CombatTurnResult = {
  takeAnotherTurn?: boolean;
};

function combatantMarkSkillUse(
  combatant: Combatant,
  skill: EquipmentSkill,
): number {
  combatant.skillUses[skill.id] ??= 0;
  combatant.skillUses[skill.id] += 1;

  const epCost = combatCombatantSkillEpCost(combatant, skill);
  combatant.ep = clamp(combatant.ep - epCost, 0, combatant.totalStats.Energy);
  return epCost;
}

function combatantLogIfDefeated(combat: Combat, combatant: Combatant): boolean {
  if (!combatantIsDead(combatant)) return false;
  if (combatant.fled) return true;

  combatMessageLog(
    combat,
    t('combat.hasBeenDefeated', {
      combatant: combatantMessageToken(combatant),
    }),
    combatant,
  );
  return true;
}

function combatantCanAct(combat: Combat, combatant: Combatant): boolean {
  if (!combatCanTakeTurn(combatant)) {
    combatMessageLog(
      combat,
      t('combat.lostTheirTurn', {
        combatant: combatantMessageToken(combatant),
      }),
    );
    return false;
  }

  const isStunned = combatCombatantCombatStatSucceedsChance(
    combatant,
    'stunChance',
  );

  if (isStunned) {
    combatMessageLog(
      combat,
      t('combat.isStunnedAndLoses', {
        combatant: combatantMessageToken(combatant),
      }),
    );
    return false;
  }

  return true;
}

// Returns the EP paid, or undefined when the combatant didn't act.
function combatantAct(
  combat: Combat,
  combatant: Combatant,
): number | undefined {
  const skills = combatAvailableSkillsForCombatant(combat, combatant).filter(
    (s) =>
      combatGetPossibleCombatantTargetsForSkill(combat, combatant, s).length >
      0,
  );

  // Manual orders, then Combat Orders, override the weighted-random pick.
  const takesOrders = combatantTakesOrders(combat, combatant);
  const combatOrderPick = takesOrders
    ? combatManualPick(combat, combatant, skills)
    : !combatant.isEnemy && combatant.combatOrders.length > 0
      ? pickSkillFromCombatOrders(combat, combatant, skills)
      : undefined;
  if (takesOrders && !combatOrderPick) return undefined;

  const chosenSkill =
    combatOrderPick?.skill ?? combatantPickSkill(combatant, skills);
  if (!chosenSkill) return undefined;

  const epPaid = combatantMarkSkillUse(combatant, chosenSkill);
  runStatsRecordSkillUse(combat, combatant, chosenSkill.family);
  combatantSkillCastEventEmit(
    combatant.id,
    contentName(chosenSkill),
    chosenSkill.sprite,
  );
  combatantPaySkillCast(combat, combatant, chosenSkill);

  if (chosenSkill.delay > 0) {
    combatantQueueDelayedSkill(
      combatant,
      chosenSkill,
      combatOrderPick,
      takesOrders,
    );
    return epPaid;
  }

  combatantUseSkill(combat, combatant, chosenSkill, combatOrderPick);
  return epPaid;
}

export function combatantStartTurn(
  combat: Combat,
  combatant: Combatant,
): CombatTurnStart {
  if (combatantIsDead(combatant)) {
    if (
      rngSucceedsChance(combatant.combatStats.reviveChance, rngRun('combat'))
    ) {
      combatMessageLog(
        combat,
        t('combat.hasSprungToLife', {
          combatant: combatantMessageToken(combatant),
        }),
        combatant,
      );

      combatCombatantTakeDamage(combatant, -combatant.totalStats.Health);

      combatUnapplyAllStatusEffects(combat, combatant);

      // Set directly, since a second heal would float another number.
      if (!combatantIsDead(combatant)) {
        combatant.hp = combatant.totalStats.Health;
      }
    } else {
      return 'over';
    }
  }

  combatantTickSkillCooldowns(combatant);

  const firedDelayed = combatantFireDelayedSkills(combat, combatant);
  if (firedDelayed && combatantLogIfDefeated(combat, combatant)) return 'over';

  combatTickCombatantStatusEffects(combat, combatant, 'TurnStart');

  if (combatantLogIfDefeated(combat, combatant)) return 'over';

  return combatantCanAct(combat, combatant) ? 'ready' : 'lost';
}

export function combatantFinishTurn(
  combat: Combat,
  combatant: Combatant,
  canAct: boolean,
): CombatTurnResult {
  const epPaid = canAct ? combatantAct(combat, combatant) : undefined;
  const acted = epPaid !== undefined;
  const idleTurn = canAct && !epPaid && !combat.manualFlee;
  if (idleTurn && !isCombatOver(combat)) combatantRegenEp(combatant);

  combatTickCombatantStatusEffects(combat, combatant, 'TurnEnd');
  combatExpireCombatantStatusEffects(combat, combatant);
  combatApplyBacklash(combat, combatant);

  if (combatantLogIfDefeated(combat, combatant)) return {};

  if (!acted) return {};

  const shouldGoAgain = combatCombatantCombatStatSucceedsChance(
    combatant,
    'repeatActionChance',
  );

  if (shouldGoAgain) {
    return {
      takeAnotherTurn: true,
    };
  }

  return {};
}

export function combatantTakeTurn(
  combat: Combat,
  combatant: Combatant,
): CombatTurnResult {
  const start = combatantStartTurn(combat, combatant);
  if (start === 'over') return {};
  return combatantFinishTurn(combat, combatant, start === 'ready');
}

function combatWaitStartDelay(current: Combat): boolean {
  const delay = current.startDelayTicks ?? 0;
  if (delay <= 0) return false;

  updateGamestate((state) => {
    if (state.world.combat) state.world.combat.startDelayTicks = delay - 1;
    return state;
  });
  return true;
}

export function combatDoCombatIteration(): void {
  const current = worldCombatState();
  if (!current) return;
  if (combatWaitStartDelay(current)) return;

  if (!combatRevivePending(current) && combatCheckIfOver(current)) return;
  if (combatManualAwaitingOrders(current)) return;

  // The engine mutates combatants in place and committed state is frozen, so each step works on its own copy.
  const combat = structuredClone(current);

  beginCombatLogCommits();
  runStatsCombatBegin();

  const escaped = combatStep(combat);
  if (escaped) {
    combatMessageLog(
      combat,
      t('combat.thePartyEscaped'),
      undefined,
      undefined,
      'escaped',
    );
    syncPartyHpFromCombat(combat.heroes);
  }
  gamestateFreezeSubtree(combat);
  updateGamestate((state) => {
    state.world.combat = escaped ? undefined : combat;
    runStatsCombatFlush(state);
    return state;
  });

  // Manual fights end on the next tick so the overlay can show the killing blow's state first.
  if (!escaped && !combatIsManualFor(combat)) combatCheckIfOver(combat);

  endCombatLogCommits();
}

// Plays one tick of a fight in place and returns whether the party escaped; a manual hero awaiting orders holds it.
export function combatStep(combat: Combat): boolean {
  if (combatManualAwaitingOrders(combat)) return false;
  return combatIsManualFor(combat)
    ? combatDoManualStep(combat)
    : combatDoRound(combat);
}

// Picks up where a manual fight left a round half-played.
function combatDoRound(combat: Combat): boolean {
  const queue = (combat.turnQueue ??= combatBeginRound(combat));
  while (queue.length > 0) combatTakeQueuedTurn(combat, queue);
  return combatEndRound(combat);
}

// One turn per tick so each lands on screen; the skipped turns of the dead ride along with the next.
function combatDoManualStep(combat: Combat): boolean {
  // Opening a round takes its own tick, so the new order is on screen before anyone acts.
  if (!combat.turnQueue) {
    combat.turnQueue = combatBeginRound(combat);
    return false;
  }
  const queue = combat.turnQueue;
  let outcome: CombatQueuedTurnOutcome = 'skipped';
  while (outcome === 'skipped' && queue.length > 0) {
    outcome = combatTakeQueuedTurn(combat, queue);
  }
  return queue.length === 0 ? combatEndRound(combat) : false;
}

function combatBeginRound(combat: Combat): CombatTurn[] {
  combatMessageLog(
    combat,
    combat.ambushedBy
      ? t('combat.ambush', { ambusher: combat.ambushedBy })
      : t('combat.round', { round: combat.rounds + 1 }),
    undefined,
    undefined,
    combat.ambushedBy ? undefined : 'roundStart',
  );
  return combatRoundQueue(combat);
}

// Returns whether a fleeing party got away.
function combatEndRound(combat: Combat): boolean {
  combat.turnQueue = undefined;
  if (combat.ambushedBy) combat.ambushedBy = undefined;
  else combatCountRound(combat);

  const escaped = combatManualEscaped(combat);
  combat.manualFlee = undefined;
  return escaped;
}

function combatTakeQueuedTurn(
  combat: Combat,
  queue: CombatTurn[],
): CombatQueuedTurnOutcome {
  const turn = queue[0];
  const combatant = combatTurnCombatant(combat, turn);
  const wasDead = !combatant || combatantIsDead(combatant);
  const result = combatant ? combatPlayTurn(combat, turn, combatant) : {};
  if (result === 'waiting') return 'waiting';

  queue.shift();
  combat.manualAction = undefined;
  if (combatant && result.takeAnotherTurn && !turn.bonus) {
    combatMessageLog(
      combat,
      t('combat.wasBlessedByThe', {
        combatant: combatantMessageToken(combatant),
      }),
    );
    queue.unshift({ combatantId: combatant.id, bonus: true });
  }
  return wasDead && (!combatant || combatantIsDead(combatant))
    ? 'skipped'
    : 'taken';
}

// A hero who needs orders stops after the start of the turn and resumes there once they arrive.
function combatPlayTurn(
  combat: Combat,
  turn: CombatTurn,
  combatant: Combatant,
): CombatTurnResult | 'waiting' {
  if (turn.awaitingOrders) {
    if (combat.manualFlee)
      combatMessageLog(combat, t('combat.thePartyTriesTo'));
    return combatantFinishTurn(combat, combatant, true);
  }

  const start = combatantStartTurn(combat, combatant);
  if (start === 'over') return {};
  // Nobody is left to act on, so the hero passes instead of being asked.
  if (isCombatOver(combat) && combatantTakesOrders(combat, combatant)) {
    return combatantFinishTurn(combat, combatant, false);
  }
  if (start === 'ready' && combatManualNeedsOrders(combat, combatant)) {
    turn.awaitingOrders = true;
    return 'waiting';
  }
  return combatantFinishTurn(combat, combatant, start === 'ready');
}

function combatCountRound(combat: Combat): void {
  const previousRounds = combat.rounds;
  combat.rounds++;

  const previousMultiplierTier = Math.floor(previousRounds / 25);
  const currentMultiplierTier = Math.floor(combat.rounds / 25);

  if (
    currentMultiplierTier > previousMultiplierTier &&
    currentMultiplierTier > 0
  ) {
    const damageIncreasePercent = currentMultiplierTier * 25;
    combatMessageLog(
      combat,
      t('combat.dueToExhaustionDamage', { damageIncreasePercent }),
    );
  }
}
