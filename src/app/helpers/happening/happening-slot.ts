import { ledgerMark } from '@felfhenor/core';
import { getEntry } from '@helpers/content/content';
import { happeningsState } from '@helpers/state-game';
import type {
  GameState,
  HappeningContent,
  HappeningId,
  WorldNodeEntry,
} from '@interfaces';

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

function happeningContentId(happening: HappeningContent): string {
  return happening.kind === 'Fight'
    ? happening.encounterId
    : happening.exchangeNodeId;
}

// An occupied slot resolves to its happening's content; every other node to its own name.
export function nodeContentKey(nodeName: string): string {
  const happening = happeningAtSlot(nodeName);
  return happening ? happeningContentId(happening) : nodeName;
}

export function worldNodeContentKey(entry: WorldNodeEntry): string {
  return nodeContentKey(entry.nodeName);
}

// State-only so it can run in the same write as whatever resolved it.
export function happeningResolveInState(
  state: GameState,
  slotName: string,
): HappeningId | undefined {
  const active = state.happenings.active[slotName];
  if (!active) return undefined;

  ledgerMark(state.happenings.resolved, active.happeningId);
  const happening = getEntry<HappeningContent>(active.happeningId);
  if (happening?.onResolve !== 'ReturnToPool') {
    ledgerMark(state.happenings.removed, active.happeningId);
  }
  delete state.happenings.active[slotName];
  return active.happeningId;
}
