import {
  happeningAtSlot,
  isRandomEventSlot,
} from '@helpers/happening/happening-slot';
import { contentDescription } from '@helpers/i18n/i18n-content';
import { getMap } from '@helpers/maps';
import { tiledObjectSpriteFrame } from '@helpers/pixi/tiled-map';
import {
  worldNodeCaravan,
  worldNodeCollectibleGate,
  worldNodeDisplayContent,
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
  WorldNodeSprite,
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

// A slot shows its happening; any other node shows its content's sprite, if set.
export function worldNodeSprite(
  entry: WorldNodeEntry,
): WorldNodeSprite | undefined {
  if (isRandomEventSlot(entry)) return happeningAtSlot(entry.nodeName);

  const content = worldNodeDisplayContent(entry);
  return content?.sprite
    ? { sprite: content.sprite, spritesheet: content.spritesheet ?? 'monster' }
    : undefined;
}

// Slots never show their Tiled art, which is only for mappers.
export function isWorldNodeTileReplaced(entry: WorldNodeEntry): boolean {
  return isRandomEventSlot(entry) || !!worldNodeDisplayContent(entry)?.sprite;
}
