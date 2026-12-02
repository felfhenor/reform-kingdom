import { getEntry } from '@helpers/content/content';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { notifySuccess } from '@helpers/engine/notify';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { applyMaterialIncome } from '@helpers/item/materials';
import { tradeGoodsLogPart, tradeLog } from '@helpers/item/trade';
import { updateGamestate } from '@helpers/state-game';
import type { TaskContent, TaskId } from '@interfaces';

function tasksAnnounceClaimed(claimed: TaskContent[]): void {
  if (claimed.length === 0) return;

  notifySuccess(
    claimed.length === 1
      ? t('taskClaim.claimedTheRewardFor', { name: contentName(claimed[0]) })
      : t('taskClaim.claimedTheRewardsFor', { count: claimed.length }),
  );

  claimed.forEach((task) => {
    tradeLog(
      'Miscellaneous',
      'claimedTask',
      task.rewards.map((reward) =>
        tradeGoodsLogPart({ itemId: reward.itemId }, reward.quantity),
      ),
      [{ html: `**${contentName(task)}**` }],
    );
    analyticsSendDesignEvent('Task:Claim');
    analyticsSendDesignEvent(`Task:Claim:${analyticsSafeSegment(task.name)}`);
  });
}

export async function tasksClaim(taskIds: TaskId[]): Promise<void> {
  const claimed: TaskContent[] = [];

  await updateGamestate((state) => {
    taskIds.forEach((taskId) => {
      const entry = state.tasks[taskId];
      const task = getEntry<TaskContent>(taskId);
      if (!task || !entry?.completedAt || entry.claimedAt) return;

      task.rewards.forEach((reward) =>
        applyMaterialIncome(state, reward.itemId, reward.quantity),
      );
      entry.claimedAt = Date.now();
      claimed.push(task);
    });
    return state;
  });

  tasksAnnounceClaimed(claimed);
}
