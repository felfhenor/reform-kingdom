import { happeningAtSlot } from '@helpers/happening/happening-slot';
import {
  worldNodeCaravan,
  worldNodeEncounter,
  worldNodeEncounterRandom,
  worldNodeGathering,
  worldNodeTown,
} from '@helpers/world-node/world-nodes';
import type {
  HappeningKind,
  LevelRange,
  WorldNodeEntry,
  WorldNodeInteractionKind,
} from '@interfaces';

export function worldNodeLevelRange(
  entry: WorldNodeEntry,
): LevelRange | undefined {
  const townLevel = worldNodeTown(entry)?.level;

  return (
    worldNodeEncounter(entry)?.levelRange ??
    worldNodeGathering(entry)?.levelRange ??
    worldNodeEncounterRandom(entry)?.levelRange ??
    worldNodeCaravan(entry)?.level ??
    (townLevel !== undefined ? { min: townLevel, max: townLevel } : undefined)
  );
}

const HAPPENING_INTERACTION_KINDS: Record<
  HappeningKind,
  WorldNodeInteractionKind
> = {
  Fight: 'Explore',
  Exchange: 'Exchange',
  Choice: 'Choice',
};

function happeningInteractionKind(
  entry: WorldNodeEntry,
): WorldNodeInteractionKind | undefined {
  const happening = happeningAtSlot(entry.nodeName);
  return happening ? HAPPENING_INTERACTION_KINDS[happening.kind] : undefined;
}

// What the always-on map label (`pixiIndicatorNodeLabelCreate`) shows so nodes are distinguishable at a glance.
export function worldNodeInteractionKind(
  entry: WorldNodeEntry,
): WorldNodeInteractionKind | undefined {
  switch (entry.nodeData.type) {
    case 'GatherNode':
      return 'Gather';
    case 'ExploreNode':
      return 'Explore';
    case 'RandomEvent':
      return happeningInteractionKind(entry);
    case 'ExploreRandomNode':
      return 'ExploreRandom';
    case 'CaravanNode':
      return 'Trade';
    case 'Shrine':
      return 'Shrine';
    case 'Outpost':
      return 'Outpost';
    case 'Trainer':
      return 'Trainer';
    case 'ExchangeNode':
      return 'Exchange';
    case 'CollectibleGate':
      return 'Gate';
    case 'TeleportNode':
    case 'Kingdom':
    case 'NonPlayerKingdom':
      return 'Travel';
    default:
      return undefined;
  }
}
