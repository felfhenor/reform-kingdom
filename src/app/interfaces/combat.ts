import type { HasAnimation } from '@interfaces/artable';
import type { CharacterId } from '@interfaces/character';
import type {
  CombatOrderClause,
  CombatOrderPick,
} from '@interfaces/combat-order';
import type { CurseKind } from '@interfaces/content-affix';
import type { EncounterId } from '@interfaces/content-encounter';
import type { EncounterRandomId } from '@interfaces/content-encounter-random';
import type { JobId } from '@interfaces/content-job';
import type {
  EquipmentSkill,
  EquipmentSkillId,
} from '@interfaces/content-skill';
import type {
  StatusEffect,
  StatusEffectBlock,
} from '@interfaces/content-statuseffect';
import type {
  ElementBlock,
  ElementResistanceBlock,
  GameElement,
} from '@interfaces/element';
import type { Branded } from '@interfaces/identifiable';
import type { SkillStatBonus, StatBlock } from '@interfaces/stat';

export type CombatId = Branded<string, 'CombatId'>;

export type CombatantStatusEffectData = {
  isFrozen?: boolean;
};

export type CombatStat =
  | 'repeatActionChance'
  | 'skillStrikeAgainChance'
  | 'redirectionChance'
  | 'missChance'
  | 'debuffIgnoreChance'
  | 'damageReflectPercent'
  | 'healingIgnorePercent'
  | 'reviveChance'
  | 'stunChance'
  | 'epCostIncreasePercent'
  | 'agroValue'
  | 'coverThreshold';

export type CombatStatBlock = Record<CombatStat, number>;

// Flat additions to debuffs a hero lands: chance in percent points, duration in turns.
export type DebuffPotency = {
  chance: number;
  duration: number;
};

// Only agroValue is a flat weight - every other combat stat is a 0-100 percent chance/modifier.
export type CombatantTargettingType =
  | 'Random'
  | 'Strongest'
  | 'Weakest'
  | 'Self'
  | 'SpecificHero'
  | 'MatchingAllies'
  | 'MatchingEnemies';

// One step of a combatant's target priority list - tried in order, first non-empty result wins.
// jobId, when set, narrows the pool to that job before type's mode picks from it (e.g. Weakest + jobId: Healer -> the weakest healer).
export type TargettingPriorityEntry = {
  type: CombatantTargettingType;
  jobId?: JobId;
};

// Extra context only the Self/SpecificHero/Matching* targeting modes need.
export type CombatTargetModeContext = {
  combatant: Combatant;
  targetCharacterId?: CharacterId;
  matchingCombatants?: Combatant[];
};

// Keeps the cast's target override; matched combatants can't survive the per-round clone, so a manual pick keeps their ids.
export type CombatantDelayedSkill = Omit<
  CombatOrderPick,
  'matchingCombatants'
> & {
  turnsRemaining: number;
  // Optional so mid-combat saves still load.
  id?: string;
  matchingCombatantIds?: string[];
};

export type Combatant = HasAnimation & {
  id: string;
  // Monsters' is English; older saves have only this to display.
  name: string;
  // Monster-only "A", "B", ... so the display name can be rebuilt in the player's language.
  indexLabel?: string;

  isEnemy: boolean;
  // Enemy-only MonsterId source for post-combat rewards; untyped to avoid a circular import.
  monsterId?: string;
  summonerId?: string;

  // Percent damage bonus per MonsterType (keyed by string, same reasoning as `monsterId`, to avoid a circular import with content-monster.ts). Only heroes populate this, from equipped-gear affixes.
  monsterTypeDamageBonus?: Record<string, number>;

  // Gear-granted extra damageScaling per skill family. Only heroes populate this.
  skillStatBonuses?: SkillStatBonus[];

  // Only heroes populate this. Optional so mid-combat saves still load.
  debuffPotency?: DebuffPotency;

  level: number;
  hp: number;
  ep: number;
  // Optional so mid-combat saves still load.
  shield?: number;

  // Priority list of targeting modes, tried in order.
  targetting: TargettingPriorityEntry[];
  // Set for hero combatants only, so a monster's targetting entries can narrow by jobId.
  jobId?: JobId;
  // Resolved once at Combatant creation from the owning hero's current job (empty for monsters).
  combatOrders: CombatOrderClause[];

  baseStats: StatBlock;
  statBoosts: StatBlock;
  totalStats: StatBlock;

  combatStats: CombatStatBlock;

  resistance: ElementResistanceBlock;
  // Elemental boon.
  affinity: ElementBlock;
  // Elements given to non-elemental damaging techniques by gear. Optional so mid-combat saves still load.
  gearElements?: GameElement[];
  tagResistance: StatusEffectBlock;

  skillIds: EquipmentSkillId[];
  skillRefs: EquipmentSkill[];
  // Known but unusable with the equipped weapon; shown disabled in manual combat.
  weaponBlockedSkills?: EquipmentSkill[];
  skillWeights: Record<EquipmentSkillId, number>;

  skillUses: Record<EquipmentSkillId, number>;
  // Optional so mid-combat saves still load.
  delayedSkills?: CombatantDelayedSkill[];
  skillCooldowns?: Record<EquipmentSkillId, number>;

  statusEffects: StatusEffect[];
  statusEffectData: CombatantStatusEffectData;
  // Left the fight alive: counts as gone, but gives no XP, kill or drops.
  fled?: boolean;

  // Summed curse values from worn gear; optional so mid-combat saves still load.
  curses?: Partial<Record<CurseKind, number>>;
  // Party healing since this Backlash wearer's last turn ended.
  backlashHealing?: number;

  sprite?: string;
};

export type Combat = {
  id: CombatId;
  locationName: string;
  locationPosition: { x: number; y: number };
  rounds: number;
  heroes: Combatant[];
  // Town NPC allies (e.g. raid defenders) - fight alongside heroes but don't count toward the loss check.
  helpers: Combatant[];
  guardians: Combatant[];

  encounterId?: EncounterId;
  encounterRandomId?: EncounterRandomId;
  fightIndex?: number;
  // Rolled on an encounter's first fight and reused by the rest; optional so mid-combat saves still load.
  encounterLevel?: number;
  // Raw kill XP from this node's earlier fights, only paid out once the whole node is cleared.
  heldXp?: number[];
  // Untyped (not TownId) to avoid a circular import.
  raidTownId?: string;
  summonCount?: number;
  // Shared by both sides; optional so mid-combat saves still load.
  elements?: ElementBlock;
  // The hero whose Ambush succeeded; set means the heroes' free round hasn't run yet.
  ambushedBy?: string;
  // Ticks to wait before the first round, e.g. a pause between an encounter's fights.
  startDelayTicks?: number;
  // The current round's turns still to play, front first; unset between rounds.
  turnQueue?: CombatTurn[];
  // The front hero's confirmed order in a manual fight; cleared once that turn runs.
  manualAction?: CombatManualAction;
  // Heroes skip the rest of the round, then escape if any survive it.
  manualFlee?: boolean;
  // A hero fell to a hit they took covering an ally.
  heroDiedCovering?: boolean;
  // A hero's reflected damage killed an enemy.
  heroRetaliationKill?: boolean;
  // Set on Colosseum fights, which never touch world state.
  simulation?: CombatSimulation;
};

export type CombatEventScope = {
  keyPrefix: string;
  muted: boolean;
};

export type CombatSimulation = {
  manual: boolean;
  // Batch runs skip logging and status-card events entirely.
  quiet: boolean;
  // The encounter's map, which is not where the party stands.
  mapName?: string;
};

export type CombatTurn = {
  combatantId: string;
  // An elemental blessing's extra turn, which can't earn another.
  bonus?: boolean;
  // Its start-of-turn effects have run and it waits on manual orders.
  awaitingOrders?: boolean;
};

// over: the turn is done; lost: it can't act but its end-of-turn effects still run.
export type CombatTurnStart = 'over' | 'lost' | 'ready';

export type CombatQueuedTurnOutcome = 'waiting' | 'taken' | 'skipped';

export type CombatManualAction = {
  skillId: EquipmentSkillId;
  targetId?: string;
};

// A combatant HP change; amount is signed for display (positive = heal).
export type DamageEventVariant =
  'critical' | 'miss' | 'block' | 'energy' | 'xp' | 'shield';

// Miss/block events carry an amount of 0 (the variant picks the label instead of a number); energy and xp are gains of those resources rather than HP, and shield is a hit the shield soaked up.
export type CombatantDamageEvent = {
  id: string;
  combatantId: string;
  amount: number;
  variant?: DamageEventVariant;
};

// What one technique did to a single target, before it's logged.
// What a hit really did to HP: positive is damage, negative is healing, both after the shield and the HP clamp.
export type CombatHpChange = {
  hpDelta: number;
  absorbed: number;
  died: boolean;
};

export type CombatTechniqueDamage = {
  dealt: number;
  hpChange?: CombatHpChange;
  prevented: number;
};

export type CombatTechniqueOutcome = {
  damage: number;
  damageText: string;
  isCriticalHit: boolean;
  retaliationDamage: number;
  summon?: Combatant;
  hpChange?: CombatHpChange;
  // Damage that defense or resistance kept off a damaging hit.
  prevented: number;
  bulwark?: { bearer: Combatant; share: number };
};

// Pushed when a combatant resolves which skill to use for their turn, to flash the skill's icon/name on their status card.
export type CombatantSkillCastEvent = {
  id: string;
  combatantId: string;
  skillName: string;
  skillSprite: string;
};
