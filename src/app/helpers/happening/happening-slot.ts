import { getEntry } from '@helpers/content/content';
import { happeningsState } from '@helpers/state-game';
import type { HappeningContent, WorldNodeEntry } from '@interfaces';

export function isRandomEventSlot(entry: WorldNodeEntry): boolean {
  return entry.nodeData.type === 'RandomEvent';
}

export function happeningAtSlot(
  nodeName: string,
): HappeningContent | undefined {
  const active = happeningsState().active[nodeName];
  return active ? getEntry<HappeningContent>(active.happeningId) : undefined;
}

export function isRandomEventSlotEmpty(entry: WorldNodeEntry): boolean {
  return isRandomEventSlot(entry) && !happeningAtSlot(entry.nodeName);
}

// A slot with a fight resolves to its encounter; every other node to its own name.
export function worldNodeContentKey(entry: WorldNodeEntry): string {
  if (!isRandomEventSlot(entry)) return entry.nodeName;
  const happening = happeningAtSlot(entry.nodeName);
  return happening?.kind === 'Fight' ? happening.encounterId : entry.nodeName;
}
