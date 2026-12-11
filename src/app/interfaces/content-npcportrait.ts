import type { HasSprite } from '@interfaces/artable';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { HasDescription } from '@interfaces/traits';

export type NpcPortraitId = Branded<string, 'NpcPortraitId'>;

export type NpcPortraitFaction =
  | 'Duchy'
  | 'Elfheim'
  | 'Fel'
  | 'Founder'
  | 'Goblem'
  | 'Akroki'
  | 'Orcwell'
  | 'Larsia'
  | 'Neutral';

// The description is the greeting quoted beside the portrait.
export type NpcPortraitContent = IsContentItem &
  HasDescription &
  HasSprite & {
    id: NpcPortraitId;
    __type: 'npcportrait';

    faction: NpcPortraitFaction;
  };

export type HasNpcPortrait = {
  npcPortraitId?: NpcPortraitId;
};
