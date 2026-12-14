import { getEntriesByType, getEntry } from '@helpers/content/content';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { rngChoiceWeighted } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import type {
  AffixContent,
  AffixEffect,
  AffixId,
  DropRarity,
  EquipmentContent,
  EquipmentItem,
  EquipmentItemId,
  HeroEffect,
} from '@interfaces';
import { AffixCountByRarity, EquipmentTypeToSlot } from '@interfaces';
import { sumBy } from 'es-toolkit/compat';

const CURSE_AFFIX_FAMILY = 'Curse';

export const AFFIX_ROLL_WEIGHT_BY_RARITY: Record<DropRarity, number> = {
  Common: 25,
  Uncommon: 15,
  Rare: 5,
  Mystical: 3,
  Legendary: 1,
};

// At drop weights a specific Legendary chase takes ~1700 reforges, so reforges boost flux-only affixes.
export const FLUX_ONLY_AFFIX_WEIGHT_BY_RARITY: Record<DropRarity, number> = {
  ...AFFIX_ROLL_WEIGHT_BY_RARITY,
  Mystical: 15,
  Legendary: 5,
};

export function affixMatchesEquipment(
  affix: AffixContent,
  content: EquipmentContent,
): boolean {
  if (affix.gearSlots.length === 0 && affix.gearTypes.length === 0) {
    return true;
  }

  return (
    affix.gearTypes.includes(content.type) ||
    EquipmentTypeToSlot[content.type].some((slot) =>
      affix.gearSlots.includes(slot),
    )
  );
}

// itemLevel gating applies to reforges too - it's what paces affix power with progression.
export function affixCanRollOn(
  affix: AffixContent,
  content: EquipmentContent,
  isReforge: boolean,
): boolean {
  return (
    !affix.fixedOnly &&
    affix.levelRequirement <= content.levelRequirement &&
    (isReforge || !affix.fluxOnly) &&
    affixMatchesEquipment(affix, content)
  );
}

export function affixRollWeight(
  affix: AffixContent,
  isReforge: boolean,
): number {
  return isReforge && affix.fluxOnly
    ? FLUX_ONLY_AFFIX_WEIGHT_BY_RARITY[affix.rarity]
    : AFFIX_ROLL_WEIGHT_BY_RARITY[affix.rarity];
}

function rollableAffixes(
  content: EquipmentContent,
  isReforge: boolean,
): AffixContent[] {
  return getEntriesByType<AffixContent>('affix').filter((affix) =>
    affixCanRollOn(affix, content, isReforge),
  );
}

function rollCurseAffix(content: EquipmentContent): AffixContent | undefined {
  return rngChoiceWeighted(
    rollableAffixes(content, false).filter(
      (affix) => affix.family === CURSE_AFFIX_FAMILY,
    ),
    (affix) => affixRollWeight(affix, false),
    rngRun('loot'),
  );
}

// The curse sits on top of the normal rolls, and its family keeps them curse-free.
export function rollDropAffixIds(
  content: EquipmentContent,
  cursed: boolean,
  extraAffixes: number,
): AffixId[] {
  if (content.fixedAffixIds.length > 0) return [...content.fixedAffixIds];
  const curse = cursed ? rollCurseAffix(content) : undefined;

  return rollAffixIdsOnto(
    content,
    false,
    AffixCountByRarity[content.rarity] + extraAffixes,
    curse ? [curse] : [],
  );
}

// Item rarity controls how many affixes roll; each roll is independently weighted by the affix's own rarity, so a Common item can still land a rarer affix - it just gets fewer rolls overall.
// At most one Suffix-position affix total; Prefix affixes are otherwise uncapped.
export function rollAffixIds(
  content: EquipmentContent,
  isReforge = false,
  allowCurses = true,
): AffixId[] {
  if (content.fixedAffixIds.length > 0) return [...content.fixedAffixIds];
  return rollAffixIdsOnto(
    content,
    isReforge,
    AffixCountByRarity[content.rarity],
    [],
    allowCurses ? [] : [CURSE_AFFIX_FAMILY],
  );
}

// Rolls `count` more affixes after `seed`, honoring the seed's families and suffix.
function rollAffixIdsOnto(
  content: EquipmentContent,
  isReforge: boolean,
  count: number,
  seed: AffixContent[],
  excludedFamilies: string[] = [],
): AffixId[] {
  const pool = rollableAffixes(content, isReforge);
  const rolledFamilies = new Set([
    ...excludedFamilies,
    ...seed.map((affix) => affix.family),
  ]);
  const rolledIds = seed.map((affix) => affix.id);
  let hasRolledSuffix = seed.some((affix) => affix.position === 'Suffix');

  for (let i = 0; i < count; i++) {
    const eligible = pool.filter(
      (affix) =>
        !rolledFamilies.has(affix.family) &&
        !(hasRolledSuffix && affix.position === 'Suffix'),
    );
    const picked = rngChoiceWeighted(
      eligible,
      (affix) => affixRollWeight(affix, isReforge),
      rngRun('loot'),
    );
    if (!picked) break;

    if (picked.position === 'Suffix') hasRolledSuffix = true;

    rolledFamilies.add(picked.family);
    rolledIds.push(picked.id);
  }

  return rolledIds;
}

export function equipmentItemAffixes(item: EquipmentItem): AffixContent[] {
  return item.affixIds
    .map((affixId) => getEntry<AffixContent>(affixId))
    .filter((affix): affix is AffixContent => !!affix);
}

export function equipmentItemIsCursed(item: EquipmentItem): boolean {
  return equipmentItemAffixes(item).some(
    (affix) => affix.family === CURSE_AFFIX_FAMILY,
  );
}

// Each affix can carry multiple effects.
export function equipmentItemAffixEffects(item: EquipmentItem): AffixEffect[] {
  return equipmentItemAffixes(item).flatMap((affix) => affix.effects);
}

// e.g. "Weakening" + "Copper Ring" + "of Strength"; the order comes from the translation, since languages place affixes differently.
export function equipmentItemDisplayName(
  item: EquipmentItem,
  baseName: string,
): string {
  const affixes = equipmentItemAffixes(item);
  const namesAt = (position: AffixContent['position']) =>
    affixes
      .filter((affix) => affix.position === position)
      .map(contentName)
      .join(' ');

  return t('equipment.affixedName', {
    prefixes: namesAt('Prefix'),
    base: baseName,
    suffixes: namesAt('Suffix'),
  })
    .replace(/\s+/g, ' ')
    .trim();
}

// Effect kinds already shown elsewhere in item UI (stat/resistance/combat-stat/monster-type-damage/elemental blocks, granted-skill list, infusion slot count, armory sell value, gather yield/skill stat bonus rows) - their affix's own description would be redundant.
const AFFIX_KINDS_WITH_OWN_DISPLAY = new Set<AffixEffect['kind']>([
  'Stat',
  'CombatStat',
  'Resistance',
  'GrantSkill',
  'InfusionSlot',
  'SellValue',
  'MonsterTypeDamage',
  'ElementalResistance',
  'ElementalBoon',
  'GatherYield',
  'SkillStatBonus',
  'Curse',
]);

// Affix descriptions for effects with no dedicated display elsewhere (caravan discounts) - shown as plain text in the item tooltip.
export function equipmentItemMiscAffixDescriptions(
  item: EquipmentItem,
): string[] {
  return equipmentItemAffixes(item)
    .filter((affix) =>
      affix.effects.some(
        (effect) => !AFFIX_KINDS_WITH_OWN_DISPLAY.has(effect.kind),
      ),
    )
    .map((affix) => affix.description);
}

export function equipmentItemCurseDescriptions(item: EquipmentItem): string[] {
  return equipmentItemAffixes(item)
    .filter((affix) => affix.effects.some((effect) => effect.kind === 'Curse'))
    .map((affix) => affix.description);
}

// Every copy carries the same fixed affixes, so content-only previews can show them too.
export function equipmentFixedAffixItem(
  content: EquipmentContent,
): EquipmentItem | undefined {
  if (content.fixedAffixIds.length === 0) return undefined;
  return {
    id: '' as EquipmentItemId,
    equipmentId: content.id,
    infusedItemIds: [],
    affixIds: [...content.fixedAffixIds],
  };
}

// The "narrow to one effect kind" primitive every stat/resistance/slot/sell/yield/caravan/skill resolver was reimplementing inline.
export function affixEffectsOfKind<K extends HeroEffect['kind']>(
  effects: HeroEffect[],
  kind: K,
): Extract<HeroEffect, { kind: K }>[] {
  return effects.filter(
    (effect): effect is Extract<HeroEffect, { kind: K }> =>
      effect.kind === kind,
  );
}

// Sums `.value` across effects of one kind, optionally narrowed further (e.g. by which stat/tag/tradeskill matches).
export function affixEffectSum<K extends HeroEffect['kind']>(
  effects: HeroEffect[],
  kind: K,
  matches?: (effect: Extract<HeroEffect, { kind: K }>) => boolean,
): number {
  const matching = affixEffectsOfKind(effects, kind);
  return sumBy(matches ? matching.filter(matches) : matching, (effect) =>
    'value' in effect ? effect.value : 0,
  );
}
