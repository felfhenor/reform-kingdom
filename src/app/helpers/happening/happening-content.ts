import { getEntriesByType } from '@helpers/content/content';
import type { HappeningContent } from '@interfaces';

export function happeningsAll(): HappeningContent[] {
  return getEntriesByType<HappeningContent>('happening');
}

export function isHappeningTriggered(happening: HappeningContent): boolean {
  return happening.spawnConditions.length > 0;
}

export function isHappeningTimed(happening: HappeningContent): boolean {
  return !isHappeningTriggered(happening) && !happening.firstVisit;
}
