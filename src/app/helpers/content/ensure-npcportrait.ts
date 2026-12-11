import { VALID_NPC_PORTRAIT_FACTIONS } from '@helpers/content/ensure-helpers-constants';
import { ensureEnumValue } from '@helpers/content/ensure-helpers-core';
import type {
  HasNpcPortrait,
  NpcPortraitContent,
  NpcPortraitId,
} from '@interfaces';

export function ensureNpcPortrait(
  portrait: Partial<NpcPortraitContent>,
): Required<NpcPortraitContent> {
  return {
    id: portrait.id ?? ('UNKNOWN' as NpcPortraitId),
    name: portrait.name ?? 'UNKNOWN',
    __type: 'npcportrait',
    description: portrait.description ?? 'UNKNOWN',
    sprite: portrait.sprite ?? '',
    faction: ensureEnumValue(
      portrait.faction,
      VALID_NPC_PORTRAIT_FACTIONS,
      'Neutral',
    ),
  };
}

export function ensureNpcPortraitLink(
  content: Partial<HasNpcPortrait>,
): Required<HasNpcPortrait> {
  return {
    npcPortraitId: content.npcPortraitId ?? ('UNKNOWN' as NpcPortraitId),
  };
}
