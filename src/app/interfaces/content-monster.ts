import type { HasAnimation } from '@interfaces/artable';
import type { CombatStat, TargettingPriorityEntry } from '@interfaces/combat';
import type { EquipmentSkillId } from '@interfaces/content-skill';
import type {
  StatusEffectBlock,
  StatusEffectId,
} from '@interfaces/content-statuseffect';
import type {
  DropLevelRange,
  DroppedReward,
  HasRarity,
  LeveledRange,
} from '@interfaces/droppable';
import type { ElementResistanceBlock } from '@interfaces/element';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { StatBlock } from '@interfaces/stat';
import type { HasDescription, HasPostFel } from '@interfaces/traits';

export type MonsterId = Branded<string, 'MonsterId'>;

export type MonsterType =
  | 'Humanoid'
  | 'Demon'
  | 'Amalgamation'
  | 'Insect'
  | 'Beast'
  | 'Spirit'
  | 'Forgetter'
  | 'Devourer';

export type MonsterSkill = DropLevelRange & {
  skillId: EquipmentSkillId;
  weight: number;
};

export type MonsterStartingStatusEffect = {
  statusEffectId: StatusEffectId;
  duration: number;
};

export type MonsterContent = IsContentItem &
  HasPostFel &
  HasDescription &
  HasAnimation &
  HasRarity & {
    id: MonsterId;
    baseStats: StatBlock;
    statsPerLevel: StatBlock;
    combatStats: Record<CombatStat, number>;

    types: MonsterType[];

    // Negative = weakness.
    elementalResistances?: ElementResistanceBlock;

    debuffResistances?: Partial<StatusEffectBlock>;

    // Priority list of targeting modes, tried in order.
    targetting: TargettingPriorityEntry[];

    xp: LeveledRange;

    drops: DroppedReward[];

    skills: MonsterSkill[];

    startingStatusEffects: MonsterStartingStatusEffect[];
  };
