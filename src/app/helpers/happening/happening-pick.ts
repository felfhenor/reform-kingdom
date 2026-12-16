import { ledgerHas } from '@felfhenor/core';
import { happeningConditionsMet } from '@helpers/happening/happening-condition';
import {
  isHappeningRemovedBy,
  isHappeningTriggered,
} from '@helpers/happening/happening-content';
import { happeningSlotTags } from '@helpers/happening/happening-slot';
import { isContentRevealed } from '@helpers/lore/post-fel';
import { regionForMap } from '@helpers/lore/region-intro';
import { rngChoiceWeighted } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import {
  worldNodeByName,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type {
  DropRarity,
  GameState,
  HappeningContent,
  WorldNodeEntry,
} from '@interfaces';
import { uniq } from 'es-toolkit/compat';

const HAPPENING_RARITY_WEIGHTS: Record<DropRarity, number> = {
  Common: 50,
  Uncommon: 25,
  Rare: 15,
  Mystical: 8,
  Legendary: 2,
};

// A repeatable choice waits while the fight it handed a slot to is still on the map.
function isHappeningActive(
  state: GameState,
  happening: HappeningContent,
): boolean {
  const fights = happening.options.flatMap((option) =>
    option.results.map((result) => result.happeningId),
  );
  return Object.values(state.happenings.active).some(
    (active) =>
      active.happeningId === happening.id ||
      fights.includes(active.happeningId),
  );
}

export function isHappeningAvailable(
  state: GameState,
  happening: HappeningContent,
): boolean {
  return (
    isContentRevealed(happening, state) &&
    !ledgerHas(state.happenings.removed, happening.id) &&
    !isHappeningRemovedBy(
      state.globalEffectSums.removedWorldNodeTypes,
      happening,
    ) &&
    (state.happenings.cooldownUntil[happening.id] ?? 0) <=
      state.clock.numTicks &&
    !isHappeningActive(state, happening) &&
    happeningConditionsMet(state, happening.unlockConditions)
  );
}

function slotsOnMap(mapName: string): WorldNodeEntry[] {
  return worldNodesOfType('RandomEvent').filter(
    (entry) => entry.mapName === mapName,
  );
}

function occupiedSlotsOnMap(
  state: GameState,
  mapName: string,
): WorldNodeEntry[] {
  return slotsOnMap(mapName).filter(
    (entry) => !!state.happenings.active[entry.nodeName],
  );
}

export function isMapUnderHappeningCap(
  state: GameState,
  mapName: string,
): boolean {
  const cap = regionForMap(mapName)?.happeningCap ?? 0;
  return occupiedSlotsOnMap(state, mapName).length < cap;
}

// Triggered happenings skip the cap, so one waiting on a key item always appears.
function hasRoomFor(
  state: GameState,
  happening: HappeningContent,
  mapName: string,
): boolean {
  return (
    isHappeningTriggered(happening) || isMapUnderHappeningCap(state, mapName)
  );
}

// Falls back to every free slot when none has the tag, so a preference never blocks a spawn.
function preferredSlots(
  happening: HappeningContent,
  slots: WorldNodeEntry[],
): WorldNodeEntry[] {
  const tag = happening.preferredTag;
  const tagged = tag
    ? slots.filter((slot) => happeningSlotTags(slot).includes(tag))
    : [];
  return tagged.length > 0 ? tagged : slots;
}

export function happeningMayUseSlot(
  happening: HappeningContent,
  entry: WorldNodeEntry,
): boolean {
  return (
    happening.slotNames.length === 0 ||
    happening.slotNames.includes(entry.nodeName)
  );
}

function freeSlotsFor(
  state: GameState,
  happening: HappeningContent,
  mapName: string,
  blocked: Set<string>,
): WorldNodeEntry[] {
  return slotsOnMap(mapName).filter(
    (entry) =>
      !state.happenings.active[entry.nodeName] &&
      !blocked.has(entry.nodeName) &&
      happeningMayUseSlot(happening, entry),
  );
}

// Only visited maps with room and a free slot this happening may use.
export function happeningPlaceableMaps(
  state: GameState,
  happening: HappeningContent,
  blocked: Set<string>,
): string[] {
  return uniq(happening.maps).filter(
    (mapName) =>
      ledgerHas(state.discoveredMaps, mapName) &&
      hasRoomFor(state, happening, mapName) &&
      freeSlotsFor(state, happening, mapName, blocked).length > 0,
  );
}

function nearestDistance(
  slot: WorldNodeEntry,
  others: WorldNodeEntry[],
): number {
  return Math.min(
    ...others.map(
      (other) => Math.abs(other.x - slot.x) + Math.abs(other.y - slot.y),
    ),
  );
}

// Weighted by distance to the nearest occupied slot, so happenings spread across the map.
export function happeningSpreadSlotPick(
  free: WorldNodeEntry[],
  occupied: WorldNodeEntry[],
): WorldNodeEntry | undefined {
  return rngChoiceWeighted(
    free,
    (slot) => (occupied.length === 0 ? 1 : nearestDistance(slot, occupied)),
    rngRun('happening'),
  );
}

export function happeningSlotPickOnMap(
  state: GameState,
  happening: HappeningContent,
  mapName: string,
  blocked: Set<string>,
): WorldNodeEntry | undefined {
  if (!hasRoomFor(state, happening, mapName)) return undefined;

  return happeningSpreadSlotPick(
    preferredSlots(happening, freeSlotsFor(state, happening, mapName, blocked)),
    occupiedSlotsOnMap(state, mapName),
  );
}

function happeningPlace(
  state: GameState,
  happening: HappeningContent,
): WorldNodeEntry | undefined {
  const flag = happening.spawnConditions.find(
    (condition) => condition.kind === 'HappeningFlag',
  );
  const slotName = flag ? state.happenings.flagSlots[flag.flag] : undefined;
  return slotName ? worldNodeByName(slotName) : undefined;
}

// Ignores the party's tile and the map cap, since the party usually stands on the choice that set the flag.
// A place lost to a map edit falls back to a normal pick instead of waiting forever.
export function happeningTriggeredSlotPick(
  state: GameState,
  happening: HappeningContent,
  blocked: Set<string>,
): WorldNodeEntry | undefined {
  const place = happening.spawnInPlace
    ? happeningPlace(state, happening)
    : undefined;
  if (!place) return happeningSlotPick(state, happening, blocked);
  return state.happenings.active[place.nodeName] ? undefined : place;
}

export function happeningSlotPick(
  state: GameState,
  happening: HappeningContent,
  blocked: Set<string>,
): WorldNodeEntry | undefined {
  const maps = happeningPlaceableMaps(state, happening, blocked);
  const mapName = rngChoiceWeighted(maps, () => 1, rngRun('happening'));
  return mapName
    ? happeningSlotPickOnMap(state, happening, mapName, blocked)
    : undefined;
}

export function happeningRarityWeight(happening: HappeningContent): number {
  return HAPPENING_RARITY_WEIGHTS[happening.rarity] ?? 0;
}

// Rolls a rarity tier among the candidates' tiers, then a candidate within it.
export function happeningTimedPick(
  candidates: HappeningContent[],
): HappeningContent | undefined {
  const tiers = uniq(candidates.map((happening) => happening.rarity));
  const tier = rngChoiceWeighted(
    tiers,
    (rarity) => HAPPENING_RARITY_WEIGHTS[rarity],
    rngRun('happening'),
  );
  return rngChoiceWeighted(
    candidates.filter((happening) => happening.rarity === tier),
    () => 1,
    rngRun('happening'),
  );
}
