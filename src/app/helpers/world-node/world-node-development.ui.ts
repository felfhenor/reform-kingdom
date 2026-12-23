import { miscellaneousMessageLog } from '@helpers/combat/combat-log';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { updateGamestate } from '@helpers/state-game';
import { isPartyAtNode } from '@helpers/world';
import { worldNodeCanAffordCost } from '@helpers/world-node/world-node-cost';
import {
  worldNodeDevelopable,
  worldNodeDevelopmentBegin,
} from '@helpers/world-node/world-node-development-state';
import type { CostItem } from '@interfaces';
import { WORLD_NODE_TYPE_BY_CONTENT_TYPE } from '@interfaces';

export function worldNodeDevelopBlockedReason(
  nodeName: string,
  costs: CostItem[],
): string | undefined {
  if (!isPartyAtNode(nodeName)) return t('travel.notHere');
  return worldNodeCanAffordCost(costs)
    ? undefined
    : t('worldNodeDevelopment.notEnoughMaterials');
}

// Re-validated inside the callback so a double-click can't pay twice.
export async function worldNodeDevelopStart(
  nodeName: string,
): Promise<boolean> {
  const content = worldNodeDevelopable(nodeName);
  if (!content || !isPartyAtNode(nodeName)) return false;

  let targetLevel = 0;
  await updateGamestate((state) => {
    targetLevel = worldNodeDevelopmentBegin(state, nodeName, content);
    return state;
  });
  if (targetLevel === 0) return false;

  miscellaneousMessageLog(
    content.__type === 'outpost' && targetLevel === 1
      ? t('worldNodeDevelopment.thePartyHasBegun', {
          name: contentName(content),
        })
      : t('worldNodeDevelopment.thePartyHasBegun2', {
          name: contentName(content),
          targetLevel,
        }),
  );
  analyticsSendDesignEvent(
    `World:${WORLD_NODE_TYPE_BY_CONTENT_TYPE[content.__type]}:LevelUp:${analyticsSafeSegment(nodeName)}`,
  );
  return true;
}
