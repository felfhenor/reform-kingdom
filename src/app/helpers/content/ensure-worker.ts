import { defaultWorkerStats } from '@helpers/defaults';
import type { WorkerContent, WorkerId, WorkerStatBlock } from '@interfaces';

function ensureWorkerStats(
  statblock: Partial<WorkerStatBlock> = {},
): Required<WorkerStatBlock> {
  return Object.assign({}, defaultWorkerStats(), statblock);
}

export function ensureWorker(
  worker: Partial<WorkerContent>,
): Required<WorkerContent> {
  const baseStats = ensureWorkerStats(worker.baseStats);
  // Floor the BASE value only (not statsPerLevel, which can legitimately
  // be a small or zero per-level increment) so a missing/zero-authored
  // value can never produce a silent, permanent gather stall.
  baseStats.gatherSpeed = Math.max(1, baseStats.gatherSpeed);

  return {
    id: worker.id ?? ('UNKNOWN' as WorkerId),
    name: worker.name ?? 'UNKNOWN',
    __type: 'worker',
    postFel: worker.postFel ?? false,
    description: worker.description ?? 'UNKNOWN',
    sprite: worker.sprite ?? 'UNKNOWN',
    frames: worker.frames ?? 4,
    baseStats,
    rarity: worker.rarity ?? 'Common',
    statsPerLevel: ensureWorkerStats(worker.statsPerLevel),
    canUseTeleports: worker.canUseTeleports ?? true,
    rescueText: worker.rescueText ?? '',
  };
}
