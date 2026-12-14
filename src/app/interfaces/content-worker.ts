import type { HasAnimation } from '@interfaces/artable';
import type { HasRarity } from '@interfaces/droppable';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { HasDescription, HasPostFel } from '@interfaces/traits';

export type WorkerId = Branded<string, 'WorkerId'>;

export type WorkerStatBlock = Record<
  | 'capacity'
  | 'gatherSpeed'
  | 'craftSpeed'
  | 'stamina'
  | 'combatPower'
  | 'combatSpeed',
  number
>;

export type WorkerContent = IsContentItem &
  HasPostFel &
  HasRarity &
  HasDescription &
  HasAnimation & {
    id: WorkerId;

    baseStats: WorkerStatBlock;
    statsPerLevel: WorkerStatBlock;

    canUseTeleports: boolean;

    // Spoken when rescued; empty for town workers, who are never rescued.
    rescueText: string;
  };
