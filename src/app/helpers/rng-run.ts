import { rngDefault, rngSeeded } from '@helpers/rng';
import { clockState, metaState } from '@helpers/state-game';
import type { RngStream } from '@interfaces';
import type { PRNG } from 'seedrandom';

let loadTick = 0;
let streamsSeed = '';
const streams = new Map<RngStream, PRNG>();

// Streams restart from the seed and the load tick, so a reload rolls differently than an unbroken session.
export function rngRunReset(): void {
  loadTick = clockState().numTicks;
  streams.clear();
}

export function rngRun(stream: RngStream): PRNG {
  const seed = metaState().seed;
  if (!seed) return rngDefault();

  if (seed !== streamsSeed) {
    streams.clear();
    streamsSeed = seed;
  }

  const existing = streams.get(stream);
  if (existing) return existing;

  const rng = rngSeeded(`${seed}:${loadTick}:${stream}`);
  streams.set(stream, rng);
  return rng;
}
