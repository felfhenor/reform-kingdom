// Skill stat bonuses match skills by family string, so a typo silently does nothing.
// Checks each bonus targets a real, stat-scaling, hero-usable family and that
// skill-stat affixes share one family so an item rolls at most one.
import { getEntriesByType } from '@helpers/content/content';
import {
  collectSkillReferences,
  resolveSkill,
} from '@helpers/debug/analysis-skills-sources';
import {
  analysisFail,
  analysisIssueChecks,
  analysisWarn,
} from '@helpers/debug/analysis-utils';
import { getUnlockedJobs } from '@helpers/hero/job';
import { skillTechniqueStatScaling } from '@helpers/hero/skill';
import { skillTreeJobSkillGrants } from '@helpers/hero/skill-tree-content';
import type {
  AffixContent,
  AnalysisIssue,
  AnalysisRunResult,
  EquipmentContent,
  EquipmentSkillContent as Skill,
  ItemContent,
  JobContent,
  SkillStatBonus,
  SkillStatBonusContext,
  SkillStatBonusSource,
  TrainerTeachingContent,
} from '@interfaces';
import { groupBy, min } from 'es-toolkit/compat';

const SKILL_ENHANCEMENT_AFFIX_FAMILY = 'Skill Enhancement';

function skillStatBonusSources(
  equipment: EquipmentContent[],
  items: ItemContent[],
  affixes: AffixContent[],
): SkillStatBonusSource[] {
  const sources: SkillStatBonusSource[] = [
    ...equipment.map((entry) => ({
      id: entry.id,
      label: `Equipment ${entry.name}`,
      bonuses: entry.skillStatBonuses ?? [],
      equipment: { type: entry.type, grantedSkillIds: entry.grantedSkillIds },
    })),
    ...items.map((entry) => ({
      id: entry.id,
      label: `Item ${entry.name}`,
      bonuses: entry.infusionSkillStatBonuses ?? [],
    })),
    ...affixes.map((entry) => ({
      id: entry.id,
      label: `Affix ${entry.name}`,
      bonuses: entry.effects.flatMap((effect) =>
        effect.kind === 'SkillStatBonus' ? [effect] : [],
      ),
      affixFamily: entry.family,
      affixLevelRequirement: entry.levelRequirement,
    })),
  ];

  return sources.filter(
    (source) =>
      source.bonuses.length > 0 ||
      source.affixFamily === SKILL_ENHANCEMENT_AFFIX_FAMILY,
  );
}

function familyOfSkill(skillRef: string): string[] {
  const skill = resolveSkill(skillRef);
  return skill ? [skill.family] : [];
}

function jobFamilies(job: JobContent): string[] {
  return skillTreeJobSkillGrants(job.id).flatMap((grant) =>
    familyOfSkill(grant.skillId),
  );
}

// Families a hero can ever cast: learned on a job path, granted by gear, or taught by a trainer.
function heroCastableFamilies(
  jobs: JobContent[],
  equipment: EquipmentContent[],
  affixes: AffixContent[],
): Set<string> {
  const teachings = getEntriesByType<TrainerTeachingContent>('trainerteaching');
  return new Set(
    collectSkillReferences(jobs, [], equipment, affixes, teachings).flatMap(
      (reference) => familyOfSkill(reference.skillRef),
    ),
  );
}

// A wearer can also get the family from other gear it equips, e.g. a whip paired with an artifact.
function equippableFamilies(
  gear: NonNullable<SkillStatBonusSource['equipment']>,
  context: SkillStatBonusContext,
): Set<string> {
  const wearers = context.jobs.filter((job) =>
    job.equippableTypes.includes(gear.type),
  );
  const wearerGear = context.equipment.filter((entry) =>
    wearers.some((job) => job.equippableTypes.includes(entry.type)),
  );

  return new Set([
    ...gear.grantedSkillIds.flatMap(familyOfSkill),
    ...wearers.flatMap(jobFamilies),
    ...wearerGear.flatMap((entry) =>
      entry.grantedSkillIds.flatMap(familyOfSkill),
    ),
  ]);
}

function skillScalesOffStat(skill: Skill): boolean {
  return skill.techniques.some(
    (technique) => skillTechniqueStatScaling(technique).length > 0,
  );
}

function unusableFamilyIssues(
  bonus: SkillStatBonus,
  source: SkillStatBonusSource,
  context: SkillStatBonusContext,
): AnalysisIssue[] {
  const { skillFamily } = bonus;

  if (!context.heroFamilies.has(skillFamily)) {
    return [
      analysisWarn(
        `boosts "${skillFamily}", which no job learns and no gear grants, so no hero can use it.`,
      ),
    ];
  }

  const { equipment } = source;
  if (!equipment) return [];
  if (equippableFamilies(equipment, context).has(skillFamily)) return [];

  return [
    analysisWarn(
      `boosts "${skillFamily}", but no job that can equip a ${equipment.type} learns or is granted it.`,
    ),
  ];
}

function bonusIssues(
  bonus: SkillStatBonus,
  source: SkillStatBonusSource,
  context: SkillStatBonusContext,
): AnalysisIssue[] {
  const skills = context.skillsByFamily.get(bonus.skillFamily);
  if (!skills) {
    return [
      analysisFail(`boosts unknown skill family "${bonus.skillFamily}".`),
    ];
  }

  const issues = unusableFamilyIssues(bonus, source, context);
  if (bonus.value === 0) {
    issues.push(
      analysisFail(`grants a 0 ${bonus.stat} bonus, which does nothing.`),
    );
  }
  if (!skills.some(skillScalesOffStat)) {
    issues.push(
      analysisFail(
        `boosts "${bonus.skillFamily}", which has no technique that scales off a stat, so the bonus never applies.`,
      ),
    );
  }

  return issues;
}

function duplicateBonusIssues(bonuses: SkillStatBonus[]): AnalysisIssue[] {
  const groups = groupBy(bonuses, (b) => `${b.skillFamily} ${b.stat}`);

  return Object.entries(groups)
    .filter(([, group]) => group.length > 1)
    .map(([key]) =>
      analysisWarn(`lists "${key}" more than once; the values are summed.`),
    );
}

function affixGroupIssues(source: SkillStatBonusSource): AnalysisIssue[] {
  if (source.affixFamily === undefined) return [];

  const hasBonus = source.bonuses.length > 0;
  const inGroup = source.affixFamily === SKILL_ENHANCEMENT_AFFIX_FAMILY;

  if (hasBonus && !inGroup) {
    return [
      analysisFail(
        `has a skill stat bonus but is in family "${source.affixFamily}" instead of "${SKILL_ENHANCEMENT_AFFIX_FAMILY}", so an item could roll several.`,
      ),
    ];
  }
  if (!hasBonus && inGroup) {
    return [
      analysisWarn(
        `is in family "${SKILL_ENHANCEMENT_AFFIX_FAMILY}" but has no skill stat bonus.`,
      ),
    ];
  }

  return [];
}

// Earliest level any job learns the second tier of a family.
function tierTwoLearnLevel(
  jobs: JobContent[],
  family: string,
): number | undefined {
  const levels = jobs.flatMap((job) => {
    const tiers = skillTreeJobSkillGrants(job.id).filter((grant) =>
      familyOfSkill(grant.skillId).includes(family),
    );
    return tiers.length > 1 ? [tiers[1].level] : [];
  });

  return min(levels);
}

function affixLevelIssues(
  source: SkillStatBonusSource,
  context: SkillStatBonusContext,
): AnalysisIssue[] {
  if (source.affixLevelRequirement === undefined) return [];
  const requirement = source.affixLevelRequirement;

  return source.bonuses.flatMap(({ skillFamily }) => {
    const learnedAt = tierTwoLearnLevel(context.jobs, skillFamily);
    if (learnedAt === undefined || requirement >= learnedAt) return [];

    return [
      analysisWarn(
        `can roll at level ${requirement}, before any job learns tier II of "${skillFamily}" (level ${learnedAt}).`,
      ),
    ];
  });
}

function sourceIssues(
  source: SkillStatBonusSource,
  context: SkillStatBonusContext,
): AnalysisIssue[] {
  return [
    ...source.bonuses.flatMap((bonus) => bonusIssues(bonus, source, context)),
    ...duplicateBonusIssues(source.bonuses),
    ...affixGroupIssues(source),
    ...affixLevelIssues(source, context),
  ];
}

export function runSkillBonusesAnalysis(): AnalysisRunResult {
  const equipment = getEntriesByType<EquipmentContent>('equipment');
  const affixes = getEntriesByType<AffixContent>('affix');
  const jobs = getUnlockedJobs();
  const context: SkillStatBonusContext = {
    skillsByFamily: new Map(
      Object.entries(
        groupBy(getEntriesByType<Skill>('skill'), (skill) => skill.family),
      ),
    ),
    heroFamilies: heroCastableFamilies(jobs, equipment, affixes),
    jobs,
    equipment,
  };

  const sources = skillStatBonusSources(
    equipment,
    getEntriesByType<ItemContent>('item'),
    affixes,
  );
  const checks = sources.flatMap((source) =>
    analysisIssueChecks(
      `skillbonus:${source.id}`,
      source.label,
      sourceIssues(source, context),
      'Every bonus targets a real, usable skill family.',
    ),
  );

  const problems = checks.filter((check) => check.status !== 'pass').length;

  return {
    checks,
    summary:
      problems === 0
        ? `All ${sources.length} skill stat bonus source(s) are valid.`
        : `${problems} problem(s) across ${sources.length} skill stat bonus source(s).`,
  };
}
