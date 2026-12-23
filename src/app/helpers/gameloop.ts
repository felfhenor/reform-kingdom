import { computed } from '@angular/core';
import { debug, error, schedulerYield } from '@felfhenor/core';
import { achievementsCheckLive } from '@helpers/achievement/achievement-check';
import { caravanProcessTick } from '@helpers/caravan/caravan-tick';
import { combatDoCombatIteration } from '@helpers/combat/combat';
import { commissionProcessTick } from '@helpers/commission/commission-tick';
import { GAMELOOP_YIELD_BUDGET_MS, TICKS_PER_YIELD } from '@helpers/config';
import { craftProcessTick } from '@helpers/crafting/crafting-queue';
import { autoModeProcessTick } from '@helpers/decree/auto-mode';
import { encounterRandomProcessTick } from '@helpers/encounter/encounter-random-tick';
import { discordUpdateStatus } from '@helpers/engine/discord';
import { timerLastSaveTick, timerTicksElapsed } from '@helpers/engine/timer';
import { gameloopReportDuration } from '@helpers/gameloop-slow';
import { happeningsProcessTick } from '@helpers/happening/happening-tick';
import { globalEffectsProcessTick } from '@helpers/hero/global-effects';
import { jobAbilityRegenProcessTick } from '@helpers/hero/job-ability-regen';
import { restingProcessTick } from '@helpers/hero/resting';
import { travelProcessTick } from '@helpers/hero/travel';
import { gatheringProcessTick } from '@helpers/item/gathering';
import { astralProjectorProcessTick } from '@helpers/kingdom/astral-projector';
import { isStoryScreenPending } from '@helpers/lore/outro';
import { isSetup } from '@helpers/setup';
import {
  gamestateTickEnd,
  gamestateTickStart,
  isGameStateReady,
  updateGamestate,
  worldCombatState,
} from '@helpers/state-game';
import { getOption } from '@helpers/state-options';
import { townSpecialtyPriorityProcessTick } from '@helpers/town/crafting/town-craft-priority-state';
import { townCraftProcessTick } from '@helpers/town/crafting/town-craft-queue';
import { townRaidProcessTick } from '@helpers/town/raid/town-raid-tick';
import { townShopProcessTick } from '@helpers/town/shop/town-shop-tick';
import { townCommissionProcessTick } from '@helpers/town/town-commission-generate';
import { townWorkerProcessTick } from '@helpers/town/worker/town-worker-tick';
import { tutorialRearmProcessTick } from '@helpers/tutorial/tutorial-seen';
import { workersProcessTick } from '@helpers/worker/worker-tick';
import { worldNodeDevelopmentProcessTick } from '@helpers/world-node/world-node-development-tick';
import { clamp } from 'es-toolkit/compat';
import { LoggerTimer } from 'logger-timer';

export const isGameloopPaused = computed(() => getOption('gameloopPaused'));

// Guards the loop from a second call landing mid-batch now that it yields - e.g. a manual `window.api.gameloop()` during a catch-up.
let isProcessingTicks = false;

export function gameloopIsProcessing(): boolean {
  return isProcessingTicks;
}

export function gameloopShouldRun(): boolean {
  return window.location.toString().includes('/game');
}

export async function gameloop(totalTicks: number): Promise<void> {
  if (!isSetup()) return;
  if (!isGameStateReady()) return;
  if (!gameloopShouldRun()) return;

  // Ahead of the pause guard so unlocks from menu actions land while paused; never mid-batch, when slices are half-written.
  if (!isProcessingTicks) achievementsCheckLive();

  // Before the pause/story screen guards, so the presence still reflects those states.
  discordUpdateStatus();

  if (isGameloopPaused()) return;
  if (isStoryScreenPending()) return;
  if (isProcessingTicks) return;

  isProcessingTicks = true;
  try {
    gamestateTickStart();

    const ticksToCalculate = totalTicks * getOption('debugTickMultiplier');
    const numTicks = clamp(ticksToCalculate, 1, 3600);

    const timer = new LoggerTimer({
      dumpThreshold: 100,
      isActive: getOption('debugGameloopTimerUpdates'),
    });

    timer.startTimer('gameloop');
    const startedAt = performance.now();
    let yieldedMs = 0;
    let ticksRun = 0;
    let ticksSinceYield = 0;
    let sliceStartedAt = startedAt;

    // Tick one at a time (not one bulk +=) so tick-driven systems see an accurate timerTicksElapsed() each iteration.
    for (let i = 0; i < numTicks; i++) {
      updateGamestate((state) => {
        state.clock.numTicks += 1;
        return state;
      });
      ticksRun++;

      travelProcessTick();
      globalEffectsProcessTick();
      astralProjectorProcessTick();
      worldNodeDevelopmentProcessTick();
      gatheringProcessTick();
      encounterRandomProcessTick();
      happeningsProcessTick();
      caravanProcessTick();
      commissionProcessTick();
      autoModeProcessTick();
      craftProcessTick();
      restingProcessTick();
      jobAbilityRegenProcessTick();
      workersProcessTick();
      townWorkerProcessTick();
      townSpecialtyPriorityProcessTick();
      townCraftProcessTick();
      townShopProcessTick();
      townRaidProcessTick();
      townCommissionProcessTick();
      tutorialRearmProcessTick();

      if (worldCombatState()) {
        combatDoCombatIteration();
      }

      // Fel can fall mid-batch; the outro should open on that tick, not after the rest of the batch.
      if (isStoryScreenPending()) break;

      // Yield time is excluded from the slow-tick check; a backgrounded tab can stall it for a second.
      ticksSinceYield++;
      const isLastTick = i === numTicks - 1;
      if (
        ticksSinceYield >= TICKS_PER_YIELD ||
        (!isLastTick &&
          performance.now() - sliceStartedAt >= GAMELOOP_YIELD_BUDGET_MS)
      ) {
        const yieldStartedAt = performance.now();
        await schedulerYield();
        sliceStartedAt = performance.now();
        yieldedMs += sliceStartedAt - yieldStartedAt;
        ticksSinceYield = 0;
      }
    }

    timer.dumpTimers((timers) => debug('Gameloop:Timers', timers));

    gamestateTickEnd();
    gameloopReportDuration(ticksRun, performance.now() - startedAt - yieldedMs);

    const currentTick = timerTicksElapsed();
    const nextSaveTick = timerLastSaveTick() + getOption('autosaveInterval');
    // A story screen holds the loop, so whatever opened it (Fel's fall) would otherwise wait unsaved behind it.
    if (currentTick >= nextSaveTick || isStoryScreenPending()) {
      // The tick has ended, so this update also writes the save.
      await updateGamestate((state) => {
        state.clock.lastSaveTick = currentTick;
        return state;
      });
      debug('Gameloop:Save', `Saving @ tick ${currentTick}`);
    }
  } catch (e) {
    // Commit, not discard: every completed update is already in the tick state, and dropping it would desync the subsystems that ran.
    gamestateTickEnd();
    error(
      'Gameloop:Tick',
      'Gameloop failed; committed progress up to the failure.',
      e,
    );
    // Not rethrown, so the caller's post-loop repaint still runs.
  } finally {
    isProcessingTicks = false;
  }
}
