import { resolvedDropLogPart } from '@helpers/combat/combat-rewards';
import { WORKER_MAX_LEVEL } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { goldCoinId, spendGold } from '@helpers/item/materials';
import { tradeGoodsLogPart, tradeLog } from '@helpers/item/trade';
import { gamestate, updateGamestate, workersState } from '@helpers/state-game';
import { workerIdleReason } from '@helpers/worker/worker-assignment';
import {
  workerIsReadyToLevelUp,
  workerLevelUpCost,
  workerXpForLevel,
  workerXpIsFull,
} from '@helpers/worker/worker-progression';
import type {
  IsContentItem,
  WorkerContent,
  WorkerId,
  WorkerIdleStatusEntry,
  WorkerLevelUpStatusEntry,
  WorkerState,
} from '@interfaces';

function workersStatusEntries<T>(
  build: (
    worker: WorkerState,
    content: WorkerContent,
    workerId: WorkerId,
  ) => T | undefined,
): T[] {
  const workers = workersState();

  return (Object.keys(workers) as WorkerId[])
    .map((workerId) => {
      const content = getEntry<WorkerContent>(workerId);
      return content ? build(workers[workerId], content, workerId) : undefined;
    })
    .filter((entry): entry is T => !!entry);
}

// One entry per rescued worker with full xp, affordable or not.
export function workersLevelUpStatusEntries(): WorkerLevelUpStatusEntry[] {
  return workersStatusEntries((worker, content, workerId) =>
    workerXpIsFull(worker)
      ? {
          workerId,
          name: contentName(content),
          sprite: content.sprite,
          frames: content.frames,
          level: worker.level,
          cost: workerLevelUpCost(worker.level),
          affordable: workerIsReadyToLevelUp(worker),
        }
      : undefined,
  );
}

export function workersIdleStatusEntries(): WorkerIdleStatusEntry[] {
  return workersStatusEntries((worker, content, workerId) => {
    const reason = workerIdleReason(worker);
    return reason
      ? {
          workerId,
          name: contentName(content),
          sprite: content.sprite,
          frames: content.frames,
          reason,
        }
      : undefined;
  });
}

export function workerLevelUpBlockedReason(
  worker: WorkerState,
): string | undefined {
  if (workerIsReadyToLevelUp(worker)) return undefined;
  if (worker.level >= WORKER_MAX_LEVEL)
    return t('playKingdomWorkers.atMaxLevel');
  return workerXpIsFull(worker)
    ? t('slotCommission.notEnoughGold')
    : t('playKingdomWorkers.needsMoreXp');
}

function workerLevelUpLog(
  workerId: WorkerId,
  level: number,
  cost: number,
): void {
  const worker = resolvedDropLogPart({ kind: 'Worker', workerId });
  tradeLog(
    'Miscellaneous',
    'promoted',
    [
      worker
        ? {
            ...worker,
            html: t('workerProgression.toLevel', { html: worker.html, level }),
          }
        : undefined,
    ],
    [tradeGoodsLogPart({ itemId: goldCoinId() }, cost)],
  );
}

// Deliberately no location/travel-state check - a worker can be leveled up
// from anywhere, not just while parked at the Duchy.
export async function workerLevelUp(workerId: WorkerId): Promise<boolean> {
  const worker = gamestate().workers[workerId];
  if (!worker) return false;
  if (!workerIsReadyToLevelUp(worker)) return false;

  let cost = 0;
  let newLevel = 0;

  await updateGamestate((state) => {
    const target = state.workers[workerId];
    if (!target || !workerIsReadyToLevelUp(target)) return state;

    cost = workerLevelUpCost(target.level);
    spendGold(state, cost);
    target.level += 1;
    target.xp = { current: 0, maximum: workerXpForLevel(target.level) };
    newLevel = target.level;

    return state;
  });
  if (newLevel === 0) return false;

  workerLevelUpLog(workerId, newLevel, cost);

  const workerName = getEntry<IsContentItem>(workerId)?.name;
  analyticsSendDesignEvent(
    workerName
      ? `Worker:LevelUp:${analyticsSafeSegment(workerName)}`
      : 'Worker:LevelUp',
  );
  return true;
}
