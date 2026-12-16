import {
  chaosCollectiblesCompletable,
  chaosCollectibleTable,
} from '@helpers/chaos/chaos-keys';
import { getEntry } from '@helpers/content/content';
import { chaosGatherChecks } from '@helpers/debug/analysis-chaos-gather';
import { chaosRouteChecks } from '@helpers/debug/analysis-chaos-routes';
import { rngSeeded } from '@helpers/rng';
import type {
  AnalysisCheck,
  AnalysisRunResult,
  CollectibleContent,
} from '@interfaces';

const SEED_COUNT = 25;

function seedCheck(seed: string): AnalysisCheck {
  const table = chaosCollectibleTable(rngSeeded(seed));
  const moved = Object.keys(table).length;
  const movedPostFel = Object.keys(table).filter(
    (id) => getEntry<CollectibleContent>(id)?.postFel,
  ).length;
  const completable = chaosCollectiblesCompletable(table);
  const status = !completable
    ? 'fail'
    : moved === 0 || movedPostFel === 0
      ? 'warning'
      : 'pass';

  return {
    id: `seed:${seed}`,
    label: seed,
    status,
    message: !completable
      ? `Seed "${seed}" places a collectible where the run can't finish.`
      : moved === 0
        ? `Seed "${seed}" found no placement and fell back to the unshuffled game.`
        : movedPostFel === 0
          ? `Seed "${seed}" moves no post-Fel collectible.`
          : `Seed "${seed}" moves ${moved} collectible(s), ${movedPostFel} post-Fel, and stays completable.`,
  };
}

// The unshuffled game must solve, or the solver's view of gates and routes is wrong.
function baseCheck(): AnalysisCheck {
  const completable = chaosCollectiblesCompletable({});
  return {
    id: 'base',
    label: 'Unshuffled',
    status: completable ? 'pass' : 'fail',
    message: completable
      ? 'The unshuffled game is completable as the key solver sees it.'
      : 'The key solver thinks the unshuffled game cannot be finished.',
  };
}

export function runChaosAnalysis(): AnalysisRunResult {
  const seeds = Array.from(
    { length: SEED_COUNT },
    (_, index) => `validate-${index}`,
  );
  const checks = [
    ...chaosRouteChecks(),
    baseCheck(),
    ...seeds.map(seedCheck),
    ...chaosGatherChecks(seeds),
  ];
  const problems = checks.filter((check) => check.status !== 'pass').length;

  return {
    checks,
    summary:
      problems === 0
        ? `Every solver route matches the travel code, the unshuffled game and ${SEED_COUNT} chaos seeds are all completable, and every gather deal can develop.`
        : `${problems} chaos check(s) need a look.`,
  };
}
