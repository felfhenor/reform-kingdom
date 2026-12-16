import type { CollectibleId } from '@interfaces/content-collectible';
import type { MonsterId } from '@interfaces/content-monster';
import type { DroppedReward } from '@interfaces/droppable';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { LevelRange } from '@interfaces/level-range';
import type { HasNodeBackground } from '@interfaces/node-background';
import type { HasDescription } from '@interfaces/traits';
import type {
  WorldNodeAnimatable,
  WorldNodeHideable,
} from '@interfaces/world-nodes';

export type EncounterId = Branded<string, 'EncounterId'>;

export type EncounterFightMonster = {
  monsterId: MonsterId;
  // Percent chance this monster joins the fight (default 100); keep at least one guaranteed.
  chance?: number;
};

export type EncounterFight = {
  monsters: EncounterFightMonster[];
  // The Founder's whisper, logged when this fight is won; empty for none.
  postFightWhisper?: string;
  // Seconds before the next fight starts.
  postFightDelay?: number;
};

export type EncounterContent = IsContentItem &
  HasDescription &
  WorldNodeHideable &
  HasNodeBackground &
  WorldNodeAnimatable & {
    id: EncounterId;
    __type: 'encounter';

    levelRange: LevelRange;

    // Skips over-level XP decay and always shows as Hard, so it stays worth hunting at any level.
    alwaysGivesFullXp: boolean;

    // Always fought by hand, for every player, and never by Decree, Colosseum, workers or intimidation.
    manualCombat: boolean;

    // Once every listed collectible is found, the node can't be fought again and shows as forgotten.
    unfightableOnceCollectibleIdsFound: CollectibleId[];

    fights: EncounterFight[];

    completionRewards: DroppedReward[];
  };
