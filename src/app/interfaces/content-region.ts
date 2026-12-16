import type { EncounterId } from '@interfaces/content-encounter';
import type { MonsterSkill } from '@interfaces/content-monster';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { BackdropTheme } from '@interfaces/pixi-config';
import type { HasDescription, HasPostFel } from '@interfaces/traits';

export type RegionId = Branded<string, 'RegionId'>;

export type RegionSeal = {
  sealEncounterId: EncounterId;
  parTicks: number;
};

// `description` is the intro blurb shown the first time the party arrives on `mapName`.
export type RegionContent = IsContentItem &
  HasDescription &
  HasPostFel & {
    id: RegionId;
    __type: 'region';

    mapName: string;

    // The name as it reads mid-sentence ("the Felway"); empty uses `name`.
    proseName: string;

    // The first clear of this encounter seals the region; sealing within parTicks of the run's start scores speed points.
    seal: RegionSeal;

    // Extra skills enemies here can roll when an EnemyExtraSkills effect is active.
    skillPool: MonsterSkill[];

    // Most happenings active on this map at once.
    happeningCap: number;

    backdropTheme: BackdropTheme;
  };
