import type { CombatStat } from '@interfaces/combat';
import type { MonsterType } from '@interfaces/content-monster';
import type { EquipmentSkillId } from '@interfaces/content-skill';
import type { StatusEffectTag } from '@interfaces/content-statuseffect';
import type { TradeskillId } from '@interfaces/content-tradeskill';
import type { DropRarity, HasRarity } from '@interfaces/droppable';
import type { GameElement, ResistanceElement } from '@interfaces/element';
import type { EquipmentItemType, EquipmentSlot } from '@interfaces/equipment';
import type { Branded, IsContentItem } from '@interfaces/identifiable';
import type { BaseStat, SkillStatBonus } from '@interfaces/stat';
import type { HasDescription } from '@interfaces/traits';

export type AffixId = Branded<string, 'AffixId'>;

export type AffixEffectStat = {
  kind: 'Stat';
  stat: BaseStat;
  value: number; // negative = curse
};

export type AffixEffectCombatStat = {
  kind: 'CombatStat';
  stat: CombatStat;
  value: number; // negative = curse
};

export type AffixEffectResistance = {
  kind: 'Resistance';
  tag: StatusEffectTag;
  value: number;
};

export type AffixEffectInfusionSlot = {
  kind: 'InfusionSlot';
  value: number;
};

export type AffixEffectGrantSkill = {
  kind: 'GrantSkill';
  skillId: EquipmentSkillId;
};

export type AffixEffectGatherYield = {
  kind: 'GatherYield';
  tradeskillId: TradeskillId;
  value: number; // flat bonus quantity per successful gather
};

export type GatherYieldBonus = Omit<AffixEffectGatherYield, 'kind'>;

export type AffixEffectSellValue = {
  kind: 'SellValue';
  value: number; // flat gold added to armory sell price
};

export type AffixEffectCaravanBuyDiscount = {
  kind: 'CaravanBuyDiscount';
  value: number; // percent off caravan purchase prices
};

export type AffixEffectCaravanSellBonus = {
  kind: 'CaravanSellBonus';
  value: number; // percent bonus on caravan sale gold
};

export type AffixEffectMonsterTypeDamage = {
  kind: 'MonsterTypeDamage';
  monsterType: MonsterType;
  value: number; // percent damage bonus against monsters of this type
};

export type AffixEffectElementalResistance = {
  kind: 'ElementalResistance';
  element: ResistanceElement;
  value: number; // negative = weakness
};

export type AffixEffectElementalBoon = {
  kind: 'ElementalBoon';
  element: GameElement;
  value: number;
};

// Gives the wearer's non-elemental damaging techniques this element.
export type AffixEffectElementConversion = {
  kind: 'ElementConversion';
  element: GameElement;
};

export type AffixEffectSkillStatBonus = SkillStatBonus & {
  kind: 'SkillStatBonus';
};

// Bulwark: % of ally damage shifts to the wearer. Backlash: wearer loses % of party healing each turn.
// Forgetful: wearer loses one random skill per fight. Burdened: wearer gains no XP, the rest gain % more. Haunted: a random debuff for `value` turns each fight.
export type CurseKind =
  'Bulwark' | 'Backlash' | 'Forgetful' | 'Burdened' | 'Haunted';

export type AffixEffectCurse = {
  kind: 'Curse';
  curse: CurseKind;
  value: number;
};

export type AffixEffect =
  | AffixEffectStat
  | AffixEffectCombatStat
  | AffixEffectResistance
  | AffixEffectInfusionSlot
  | AffixEffectGrantSkill
  | AffixEffectGatherYield
  | AffixEffectSellValue
  | AffixEffectCaravanBuyDiscount
  | AffixEffectCaravanSellBonus
  | AffixEffectMonsterTypeDamage
  | AffixEffectSkillStatBonus
  | AffixEffectElementalResistance
  | AffixEffectElementalBoon
  | AffixEffectElementConversion
  | AffixEffectCurse;

// Where this affix's name sits relative to the base item name when composing a display name, e.g. "Weakening" (Prefix) Copper Ring vs Copper Ring "of Strength" (Suffix).
export type AffixPosition = 'Prefix' | 'Suffix';

export type AffixContent = IsContentItem &
  HasDescription &
  HasRarity & {
    id: AffixId;
    __type: 'affix';

    // Cross-tier identity - an item never rolls two affixes of the same family.
    family: string;

    position: AffixPosition;

    // Only rolls on items whose base level requirement is at least this.
    levelRequirement: number;

    // Multiple effects let one affix do several things at once (e.g. a stat bonus plus a curse elsewhere).
    effects: AffixEffect[];

    // Only rolls on a Duskhall Flux reforge, never on a fresh drop/craft/purchase.
    fluxOnly: boolean;

    // Never rolls; only gear that lists it in fixedAffixIds carries it.
    fixedOnly: boolean;

    // Both empty = any item; otherwise the item must fill one of these slots or be one of these types.
    gearSlots: EquipmentSlot[];
    gearTypes: EquipmentItemType[];
  };

export const AffixCountByRarity: Record<DropRarity, number> = {
  Common: 0,
  Uncommon: 1,
  Rare: 2,
  Mystical: 3,
  Legendary: 4,
};
