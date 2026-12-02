import { DEBUFF_POTENCY_PER_RANK } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import {
  characterJobAbilities,
  jobAbilityStacks,
} from '@helpers/hero/job-ability';
import {
  jobAbilityGatherLuckOnMonsters,
  jobAbilityShrineBoostToAstral,
  jobAbilityShrineBoostToStrength,
} from '@helpers/hero/job-ability-edict';
import {
  skillTreeJobNodes,
  skillTreeNodeLevel,
} from '@helpers/hero/skill-tree-content';
import { t, tPlural } from '@helpers/i18n/i18n';
import { contentDescription, contentName } from '@helpers/i18n/i18n-content';
import type {
  Character,
  DropRarity,
  JobAbilityContent,
  JobAbilityEdictVariant,
  JobAbilityId,
  JobAbilityRank,
  JobAbilityRow,
  JobAbilityType,
  SkillTreeNodeContent,
} from '@interfaces';
import { ROMAN_NUMERAL_REVERSE } from '@interfaces';
import { clamp, sortBy } from 'es-toolkit/compat';

// Indexed by tier - 1; tiers past the end reuse the last rarity.
const JOB_ABILITY_TIER_RARITIES: DropRarity[] = ['Common', 'Uncommon'];

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

// How a rank's raw value reads to the player, per ability type.
const JOB_ABILITY_VALUE_LABELS: Record<
  JobAbilityType,
  (value: number) => string
> = {
  RestoreHealthOOC: (value) => t('jobAbility.xConPerSecond', { value }),
  RestoreEnergyOOC: (value) => t('jobAbility.xSprPerSecond', { value }),
  ShrineDurationBoost: (value) =>
    t('jobAbility.durationBonus', { value: percent(value) }),
  CommissionReputationBoost: (value) =>
    t('jobAbility.reputationBonus', { value: percent(value) }),
  AstralDurationBoost: (value) =>
    t('jobAbility.durationBonus', { value: percent(value) }),
  EncounterResetReduction: (value) =>
    t('jobAbility.resetTime', { value: percent(value) }),
  OnPathTravelSpeed: (value) =>
    t('jobAbility.onPathSpeed', { value: percent(value) }),
  OffPathTravelSpeed: (value) =>
    t('jobAbility.offPathSpeed', { value: percent(value) }),
  Intimidation: (value) =>
    t('jobAbility.enemiesSurrenderWhenLevels', { value: Math.abs(value) }),
  Ambush: (value) => t('jobAbility.chance', { value }),
  GatherYieldLuck: (value) => t('jobAbility.xLukChance', { value }),
  EquipmentDropRateBoost: (value) =>
    t('jobAbility.equipmentDropRate', { value }),
  ItemDropRateBoost: (value) => t('jobAbility.itemDropRate', { value }),
  SkillRepeatChance: (value) => t('jobAbility.skillRepeatChance', { value }),
  CoverThreshold: (value) => t('jobAbility.coversAlliesBelowHp', { value }),
  DebuffPotency: (value) => {
    const turns = value * DEBUFF_POTENCY_PER_RANK.duration;
    return tPlural('skill.debuffPotency', turns, {
      chance: value * DEBUFF_POTENCY_PER_RANK.chance,
    });
  },
};

const JOB_ABILITY_EDICT_VARIANTS: Partial<
  Record<JobAbilityType, JobAbilityEdictVariant[]>
> = {
  GatherYieldLuck: [
    {
      active: jobAbilityGatherLuckOnMonsters,
      get description() {
        return t('jobAbility.gatherLuckOnMonsters');
      },
    },
  ],
  ShrineDurationBoost: [
    {
      active: jobAbilityShrineBoostToAstral,
      get description() {
        return t('jobAbility.shrineBoostToAstral');
      },
    },
    {
      active: jobAbilityShrineBoostToStrength,
      get description() {
        return t('jobAbility.shrineBoostToStrength');
      },
      valueLabel: (value) =>
        t('jobAbility.strengthBonus', { value: percent(value) }),
    },
  ],
};

function jobAbilityEdictVariant(
  type: JobAbilityType,
): JobAbilityEdictVariant | undefined {
  return JOB_ABILITY_EDICT_VARIANTS[type]?.find((variant) => variant.active());
}

export function jobAbilityValueLabel(
  ability: JobAbilityContent,
  value: number,
): string {
  const label =
    jobAbilityEdictVariant(ability.type)?.valueLabel ??
    JOB_ABILITY_VALUE_LABELS[ability.type];
  return label?.(value) ?? `${value}`;
}

// The stacking line follows the run's edicts, so it isn't written into the content.
export function jobAbilityDescription(ability: JobAbilityContent): string {
  const description =
    jobAbilityEdictVariant(ability.type)?.description ??
    contentDescription(ability);
  const stacks = jobAbilityStacks(ability.type);
  if (stacks === undefined) return description;

  return t('jobAbility.descriptionWithStacking', {
    description,
    stacking: stacks ? t('jobAbility.stacks') : t('jobAbility.doesNotStack'),
  });
}

function jobAbilityRow(
  ability: JobAbilityContent,
  tier: number,
  current: JobAbilityRank,
  next: JobAbilityRank | undefined,
): JobAbilityRow {
  const rarityIndex = clamp(tier - 1, 0, JOB_ABILITY_TIER_RARITIES.length - 1);

  return {
    ability,
    name: `${contentName(ability)} ${ROMAN_NUMERAL_REVERSE[tier]}`,
    sprite: ability.sprite,
    rarity: JOB_ABILITY_TIER_RARITIES[rarityIndex],
    current,
    next,
  };
}

function nodeAbilityValue(
  node: SkillTreeNodeContent,
  abilityId: JobAbilityId,
): number | undefined {
  return node.effects.flatMap((effect) =>
    effect.kind === 'JobAbility' &&
    getEntry<JobAbilityContent>(effect.jobAbilityId)?.id === abilityId
      ? [effect.value]
      : [],
  )[0];
}

function abilityRankNodes(
  nodes: SkillTreeNodeContent[],
  abilityId: JobAbilityId,
): SkillTreeNodeContent[] {
  return sortBy(
    nodes.filter((node) => nodeAbilityValue(node, abilityId) !== undefined),
    (node) => skillTreeNodeLevel(nodes, node),
  );
}

// Each ability the hero holds; its tier and next rank come from the current job's tree.
export function characterJobAbilityRows(
  character: Pick<Character, 'jobId' | 'teachings' | 'skillTreeNodes'>,
): JobAbilityRow[] {
  const learned = new Set(character.skillTreeNodes?.[character.jobId] ?? []);
  const nodes = skillTreeJobNodes(character.jobId);
  const levelOf = (node?: SkillTreeNodeContent) =>
    node ? skillTreeNodeLevel(nodes, node) : 0;

  return characterJobAbilities(character).map(({ ability, value }) => {
    const ranks = abilityRankNodes(nodes, ability.id);
    const learnedCount = ranks.filter((node) => learned.has(node.id)).length;
    const nextNode = ranks[learnedCount];

    return jobAbilityRow(
      ability,
      Math.max(learnedCount, 1),
      { level: levelOf(ranks[learnedCount - 1]), value },
      nextNode
        ? {
            level: levelOf(nextNode),
            value: nodeAbilityValue(nextNode, ability.id) ?? 0,
          }
        : undefined,
    );
  });
}
