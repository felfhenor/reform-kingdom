import { RUN_SEED_MAX_LENGTH } from '@helpers/config';
import { rngSeedCode } from '@helpers/rng';
import { updateGamestate } from '@helpers/state-game';

// Uppercased so a shared code typed in lowercase gives the same run; blank rolls a fresh code.
export function setupRunSeedSet(seed: string): Promise<void> {
  const runSeed =
    seed.trim().toUpperCase().slice(0, RUN_SEED_MAX_LENGTH) || rngSeedCode();
  return updateGamestate((state) => {
    state.meta.seed = runSeed;
    return state;
  });
}
