import { contentName } from '@helpers/i18n/i18n-content';
import { regionsPreFel } from '@helpers/lore/region-intro';
import type { RunSplit, RunStatsTotals } from '@interfaces';
import { sortBy } from 'es-toolkit/compat';

// Fel needs no split of his own: his fight is the Astral Observatory's seal.
export function runSplits(totals?: Pick<RunStatsTotals, 'seals'>): RunSplit[] {
  if (!totals) return [];

  const seals = regionsPreFel().flatMap((region) => {
    const tick = totals.seals?.[region.id];
    return tick === undefined
      ? []
      : [{ key: region.id, name: contentName(region), tick }];
  });

  return sortBy(seals, (split) => split.tick);
}
