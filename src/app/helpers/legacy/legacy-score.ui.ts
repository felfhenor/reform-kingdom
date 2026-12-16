import {
  SCORE_COMPLETION_POINTS,
  SCORE_REMEMBRANCE_POINTS,
  SCORE_SEAL_POINTS,
  SCORE_SEAL_SPEED_POINTS,
} from '@helpers/config';
import { getEntriesByType } from '@helpers/content/content';
import { enumLabel } from '@helpers/i18n/i18n';
import { regionsPreFel } from '@helpers/lore/region-intro';
import type {
  RegionContent,
  RunRecord,
  RunScore,
  RunScoreRemembrance,
  RunScoreSeal,
} from '@interfaces';
import { clamp, sumBy } from 'es-toolkit/compat';

// Measured from the run's start, so a region sealed out of order is judged on its own par.
function legacySealSpeedPoints(tick: number, parTicks: number): number {
  if (parTicks <= 0) return 0;
  const underPar = clamp((parTicks - tick) / parTicks, 0, 1);
  return Math.floor(SCORE_SEAL_SPEED_POINTS * underPar);
}

function legacyRunSeals(run: RunRecord): RunScoreSeal[] {
  const seals = run.stats.run?.seals ?? {};

  return regionsPreFel().flatMap((region) => {
    const tick = seals[region.id];
    return tick === undefined
      ? []
      : [
          {
            region,
            tick,
            sealPoints: SCORE_SEAL_POINTS,
            speedPoints: legacySealSpeedPoints(tick, region.seal.parTicks),
          },
        ];
  });
}

function legacyRunRemembrance(run: RunRecord): RunScoreRemembrance[] {
  return run.stats.completion.map(({ name, current, max }) => ({
    name: enumLabel('remembranceCategory', name),
    points:
      max > 0
        ? Math.floor(SCORE_REMEMBRANCE_POINTS * clamp(current / max, 0, 1))
        : 0,
  }));
}

// Seals use current content, so a balance pass re-scores old runs; the multiplier and Remembrance totals are kept as the run ended, so new content never lowers them.
export function legacyRunScore(run: RunRecord): RunScore {
  const seals = legacyRunSeals(run);
  const remembrance = legacyRunRemembrance(run);
  const completion = run.outcome === 'Completed' ? SCORE_COMPLETION_POINTS : 0;
  const base =
    sumBy(seals, (seal) => seal.sealPoints + seal.speedPoints) +
    sumBy(remembrance, (category) => category.points) +
    completion;

  return {
    sealsTracked: run.stats.run?.seals !== undefined,
    seals,
    remembrance,
    completion,
    base,
    multiplier: run.multiplier,
    total: Math.floor(base * run.multiplier),
  };
}

// Shown on the run summary without points, so beating the post-Fel bosses still leaves a mark.
export function legacyPostFelSeals(
  run: RunRecord,
): Pick<RunScoreSeal, 'region' | 'tick'>[] {
  const seals = run.stats.run?.seals ?? {};
  return getEntriesByType<RegionContent>('region').flatMap((region) => {
    const tick = seals[region.id];
    return region.postFel && tick !== undefined ? [{ region, tick }] : [];
  });
}

// Empty when seals weren't tracked, so an old run doesn't look like it sealed nothing.
export function legacyUnsealedRegions(run: RunRecord): RegionContent[] {
  const seals = run.stats.run?.seals;
  if (!seals) return [];

  return regionsPreFel().filter((region) => seals[region.id] === undefined);
}
