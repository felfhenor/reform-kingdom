import { chaosDropTables } from '@helpers/chaos/chaos-drops';
import { chaosCollectibleTable } from '@helpers/chaos/chaos-keys';
import { chaosMonsterTable } from '@helpers/chaos/chaos-monsters';
import { rngSeeded } from '@helpers/rng';
import { globalEffectSumsState } from '@helpers/state-game';
import type { GameStateChaos } from '@interfaces';

// Separate streams, so one axis's draws never shift another's; drops still band by where shuffled monsters fight.
export function chaosGenerate(seed: string): GameStateChaos {
  const sums = globalEffectSumsState();
  const monsters = sums.chaosMonsters
    ? chaosMonsterTable(rngSeeded(`${seed}:monsters`))
    : {};
  const drops = sums.chaosDrops
    ? chaosDropTables(monsters, rngSeeded(`${seed}:drops`))
    : { items: {}, equipment: {} };
  const collectibles = sums.chaosKeys
    ? chaosCollectibleTable(rngSeeded(`${seed}:keys`))
    : {};

  return { collectibles, monsters, ...drops };
}
