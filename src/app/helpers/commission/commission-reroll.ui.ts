import { applyCommissionReroll } from '@helpers/commission/commission-reroll';
import { getEntry } from '@helpers/content/content';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { updateGamestate } from '@helpers/state-game';
import type { CaravanContent, CaravanId } from '@interfaces';

export async function commissionReroll(caravanId: CaravanId): Promise<boolean> {
  const caravan = getEntry<CaravanContent>(caravanId);
  if (!caravan) return false;

  let rerolled = false;
  await updateGamestate((state) => {
    rerolled = applyCommissionReroll(state, caravan, Date.now());
    return state;
  });

  if (rerolled) {
    analyticsSendDesignEvent(
      `Kingdom:Commission:Reroll:${analyticsSafeSegment(caravan.name)}`,
    );
  }
  return rerolled;
}
