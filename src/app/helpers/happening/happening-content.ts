import { getEntriesByType } from '@helpers/content/content';
import type { HappeningActive, HappeningContent } from '@interfaces';

export function happeningsAll(): HappeningContent[] {
  return getEntriesByType<HappeningContent>('happening');
}

export function isHappeningMerchantNode(exchangeNodeId: string): boolean {
  return happeningsAll().some(
    (happening) =>
      happening.kind === 'Exchange' &&
      happening.exchangeNodeId === exchangeNodeId,
  );
}

export function isHappeningTriggered(happening: HappeningContent): boolean {
  return happening.spawnConditions.length > 0;
}

export function isHappeningTimed(happening: HappeningContent): boolean {
  return !isHappeningTriggered(happening) && !happening.firstVisit;
}

// Undefined for a happening that stays until resolved.
export function happeningTicksLeft(
  happening: HappeningContent,
  active: HappeningActive,
  now: number,
): number | undefined {
  if (happening.lifetime <= 0) return undefined;
  return Math.max(0, active.spawnedAtTick + happening.lifetime - now);
}
