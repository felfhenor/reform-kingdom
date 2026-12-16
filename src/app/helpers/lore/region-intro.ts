import { ledgerHas } from '@felfhenor/core';
import { getEntriesByType } from '@helpers/content/content';
import { contentName, contentText } from '@helpers/i18n/i18n-content';
import { globalEffectSumsState, regionIntrosState } from '@helpers/state-game';
import type { EncounterId, RegionContent } from '@interfaces';

export function regionForMap(mapName: string): RegionContent | undefined {
  return getEntriesByType<RegionContent>('region').find(
    (region) => region.mapName === mapName,
  );
}

// Post-Fel regions sit outside score, achievements and the demo's finish line.
export function regionsPreFel(): RegionContent[] {
  return getEntriesByType<RegionContent>('region').filter(
    (region) => !region.postFel,
  );
}

export function regionSealedBy(
  encounterId: EncounterId,
): RegionContent | undefined {
  return getEntriesByType<RegionContent>('region').find(
    (region) => region.seal.sealEncounterId === encounterId,
  );
}

// Falls back to the raw map name for maps with no region.
export function regionNameForMap(mapName: string): string {
  const region = regionForMap(mapName);
  return region ? contentName(region) : mapName;
}

export function regionProseName(region: RegionContent): string {
  return contentText(region, 'proseName') || contentName(region);
}

export function regionProseNameForMap(mapName: string): string {
  const region = regionForMap(mapName);
  return region ? regionProseName(region) : mapName;
}

export function isRegionIntroSeen(mapName: string): boolean {
  return ledgerHas(regionIntrosState(), mapName);
}

export function regionIntroPending(mapName: string): RegionContent | undefined {
  if (globalEffectSumsState().skipRegionIntros) return undefined;
  if (isRegionIntroSeen(mapName)) return undefined;

  const region = regionForMap(mapName);
  return region?.description ? region : undefined;
}
