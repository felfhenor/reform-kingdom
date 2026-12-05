import { happeningAtSlot } from '@helpers/happening/happening-slot';
import { contentDescription } from '@helpers/i18n/i18n-content';
import { getMap } from '@helpers/maps';
import { tiledObjectSpriteFrame } from '@helpers/pixi/tiled-map';
import {
  worldNodeCaravan,
  worldNodeCollectibleGate,
  worldNodeEncounter,
  worldNodeEncounterRandom,
  worldNodeExchange,
  worldNodeGathering,
  worldNodeOutpost,
  worldNodeOverride,
  worldNodeShrine,
  worldNodeTown,
  worldNodeTrainer,
} from '@helpers/world-node/world-nodes';
import type {
  HappeningContent,
  TiledMap,
  TiledObjectSpriteFrame,
  WorldNodeEntry,
} from '@interfaces';

// A Choice has no backing content, so it carries its own description.
function worldNodeChoiceHappening(
  entry: WorldNodeEntry,
): HappeningContent | undefined {
  const happening = happeningAtSlot(entry.nodeName);
  return happening?.kind === 'Choice' ? happening : undefined;
}

export function worldNodeDescription(
  entry: WorldNodeEntry,
): string | undefined {
  const content = [
    worldNodeOverride(entry),
    worldNodeEncounter(entry),
    worldNodeGathering(entry),
    worldNodeEncounterRandom(entry),
    worldNodeCaravan(entry),
    worldNodeShrine(entry),
    worldNodeOutpost(entry),
    worldNodeTrainer(entry),
    worldNodeExchange(entry),
    worldNodeCollectibleGate(entry),
    worldNodeTown(entry),
    worldNodeChoiceHappening(entry),
  ].find((candidate) => candidate?.description !== undefined);
  return content ? contentDescription(content) : undefined;
}

// The map tile this node renders as - the same sprite `map-node-panel` shows
// for the currently-selected node, resolved here so any UI that lists nodes
// off-map (e.g. the Farm Node clause's node picker) can show it too.
export function worldNodeSpriteFrame(
  entry: WorldNodeEntry,
): TiledObjectSpriteFrame | undefined {
  const map = getMap(entry.mapName)?.data as TiledMap | undefined;
  if (!map) return undefined;

  return tiledObjectSpriteFrame(map, entry.nodeData);
}
