import { ledgerMark } from '@felfhenor/core';
import { getEntry } from '@helpers/content/content';
import { tiledObjectProperty } from '@helpers/pixi/tiled-map';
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

// A choice (always has a free option) or a choice's fight can't be walked away from.
export function happeningForcedAtSlot(
  nodeName: string,
): HappeningContent | undefined {
  const happening = happeningAtSlot(nodeName);
  return happening &&
    (happening.kind === 'Choice' || happening.maps.length === 0)
    ? happening
    : undefined;
}

export function happeningSlotTags(entry: WorldNodeEntry): string[] {
  return (tiledObjectProperty<string>(entry.nodeData, 'tags') ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '');
}

export function isRandomEventSlotEmpty(entry: WorldNodeEntry): boolean {
  return isRandomEventSlot(entry) && !happeningAtSlot(entry.nodeName);
}

// A Choice has no backing content, so its slot keeps its own name.
function happeningContentId(
  happening: HappeningContent,
  nodeName: string,
): string {
  switch (happening.kind) {
    case 'Fight':
      return happening.encounterId;
    case 'Exchange':
      return happening.exchangeNodeId;
    case 'Choice':
      return nodeName;
  }
}

// An occupied slot resolves to its happening's content; every other node to its own name.
export function nodeContentKey(nodeName: string): string {
  const happening = happeningAtSlot(nodeName);
  return happening ? happeningContentId(happening, nodeName) : nodeName;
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

  happeningMarkResolvedInState(state, active.happeningId);
  delete state.happenings.active[slotName];
  return active.happeningId;
}

export function happeningMarkResolvedInState(
  state: GameState,
  happeningId: HappeningId,
): void {
  ledgerMark(state.happenings.resolved, happeningId);
  happeningClearFlagsInState(state, happeningId);
  const happening = getEntry<HappeningContent>(happeningId);
  if (happening?.onResolve === 'ReturnToPool') {
    happeningStartCooldownInState(state, happeningId);
    return;
  }
  ledgerMark(state.happenings.removed, happeningId);
}

export function happeningClearFlagsInState(
  state: GameState,
  happeningId: HappeningId,
): void {
  getEntry<HappeningContent>(happeningId)?.clearFlags.forEach((flag) => {
    delete state.happenings.flags[flag];
    delete state.happenings.flagSlots[flag];
  });
}

export function happeningStartCooldownInState(
  state: GameState,
  happeningId: HappeningId,
): void {
  const cooldown = getEntry<HappeningContent>(happeningId)?.poolCooldown ?? 0;
  if (cooldown <= 0) return;
  state.happenings.cooldownUntil[happeningId] = state.clock.numTicks + cooldown;
}
