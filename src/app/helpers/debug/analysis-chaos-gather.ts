import { chaosDropTables } from '@helpers/chaos/chaos-drops';
import {
  chaosGatherDevelopable,
  chaosGatherMaps,
  chaosGatherTable,
} from '@helpers/chaos/chaos-gather';
import { chaosMonsterTable } from '@helpers/chaos/chaos-monsters';
import { rngSeeded } from '@helpers/rng';
import type { AnalysisCheck } from '@interfaces';

function gatherSeedCheck(seed: string): AnalysisCheck {
  const monsters = chaosMonsterTable(rngSeeded(`${seed}:monsters`));
  const { items } = chaosDropTables(monsters, rngSeeded(`${seed}:drops`));
  const table = chaosGatherTable(rngSeeded(`${seed}:gather`), items);
  const nodes = Object.keys(table).length;
  const total = chaosGatherMaps().flat().length;
  return {
    id: `gather:${seed}`,
    label: `Gather ${seed}`,
    status: nodes < total ? 'warning' : 'pass',
    message:
      nodes < total
        ? `Seed "${seed}" left ${total - nodes} of ${total} gather node(s) unshuffled.`
        : `Seed "${seed}" deals gather results across all ${total} node(s), and every node can still develop.`,
  };
}

// The unshuffled game must develop fully, or the gather check's view of costs is wrong.
export function chaosGatherChecks(seeds: string[]): AnalysisCheck[] {
  const developable = chaosGatherDevelopable({});
  return [
    {
      id: 'gather:base',
      label: 'Gather Unshuffled',
      status: developable ? 'pass' : 'fail',
      message: developable
        ? 'Every gather node develops fully in the unshuffled game.'
        : 'The gather check thinks some unshuffled gather node cannot develop.',
    },
    ...seeds.map(gatherSeedCheck),
  ];
}
