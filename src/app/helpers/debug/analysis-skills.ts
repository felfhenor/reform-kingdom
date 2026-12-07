// Audits skills: technique tagging, family/tier consistency, and assignment to a job, monster, equipment, affix, or teaching.
import { getEntriesByType } from '@helpers/content/content';
import { buildMonsterSpawnRanges } from '@helpers/debug/analysis-item-sources';
import {
  familyIssues,
  skillFamilyNameIssues,
} from '@helpers/debug/analysis-skills-family';
import { skillIssues } from '@helpers/debug/analysis-skills-skill';
import {
  buildSkillSourceMap,
  collectSkillReferences,
  jobIssues,
  monsterIssues,
  unequippableWeaponIssues,
  unresolvedReferenceIssues,
} from '@helpers/debug/analysis-skills-sources';
import {
  statusEffectDamageTextIssues,
  techniqueIssues,
} from '@helpers/debug/analysis-skills-technique';
import {
  analysisIssueCheck,
  analysisIssueChecks,
  analysisWarn,
} from '@helpers/debug/analysis-utils';
import { getUnlockedJobs } from '@helpers/hero/job';
import type {
  AffixContent,
  AnalysisCheck,
  AnalysisIssue,
  AnalysisParams,
  AnalysisRunResult,
  AnalysisTable,
  EncounterContent,
  EncounterRandomContent,
  EquipmentContent,
  EquipmentSkillContent,
  JobContent,
  MonsterContent,
  SkillSource,
  StatusEffectContent,
  TownContent,
  TrainerTeachingContent,
} from '@interfaces';
import { groupBy, sortBy } from 'es-toolkit/compat';

function skillAllIssues(
  skill: EquipmentSkillContent,
  sources: SkillSource[],
  jobs: JobContent[],
): AnalysisIssue[] {
  const techniques = skill.techniques.flatMap((technique, i) =>
    techniqueIssues(technique).map((issue) => ({
      ...issue,
      message: `technique ${i + 1} ${issue.message}`,
    })),
  );
  const orphan =
    sources.length === 0
      ? [
          analysisWarn(
            'is not assigned to any job path, monster, equipment, affix, or teaching.',
          ),
        ]
      : [];

  return [
    ...skillIssues(skill),
    ...skillFamilyNameIssues(skill),
    ...techniques,
    ...unequippableWeaponIssues(skill, jobs),
    ...orphan,
  ];
}

function sourceSummary(sources: SkillSource[]): string {
  const byKind = groupBy(sources, (source) => source.kind);

  return Object.entries(byKind)
    .map(([kind, list]) =>
      kind === 'Monster'
        ? `Monster x${list.length}`
        : `${kind}: ${list.map((s) => s.name).join(', ')}`,
    )
    .join('; ');
}

function inventoryTable(
  skills: EquipmentSkillContent[],
  sources: Map<string, SkillSource[]>,
): AnalysisTable {
  return {
    title: 'Skill Inventory',
    columns: [
      'Skill',
      'Family',
      'Rarity',
      'EP',
      'Uses',
      'Techniques',
      'Sources',
    ],
    rows: skills.map((skill) => ({
      Skill: skill.name,
      Family: skill.family,
      Rarity: skill.rarity,
      EP: skill.epCost,
      Uses: skill.usesPerCombat === -1 ? 'Unlimited' : skill.usesPerCombat,
      Techniques: skill.techniques.length,
      Sources: sourceSummary(sources.get(skill.id) ?? []) || 'None',
    })),
  };
}

function summarize(checks: AnalysisCheck[], skillCount: number): string {
  const failures = checks.filter((c) => c.status === 'fail').length;
  const warnings = checks.filter((c) => c.status === 'warning').length;
  if (failures === 0 && warnings === 0) {
    return `All ${skillCount} skills are tagged consistently and assigned.`;
  }

  return `${failures} skill problem(s) and ${warnings} warning(s) across ${skillCount} skills.`;
}

export function runSkillsAnalysis(
  params: AnalysisParams = {},
): AnalysisRunResult {
  const skills = sortBy(
    getEntriesByType<EquipmentSkillContent>('skill'),
    (skill) => skill.name,
  );
  const jobs = getUnlockedJobs();
  const monsters = getEntriesByType<MonsterContent>('monster');
  const references = collectSkillReferences(
    jobs,
    monsters,
    getEntriesByType<EquipmentContent>('equipment'),
    getEntriesByType<AffixContent>('affix'),
    getEntriesByType<TrainerTeachingContent>('trainerteaching'),
  );
  const sources = buildSkillSourceMap(references);
  const spawnRanges = buildMonsterSpawnRanges(
    getEntriesByType<EncounterContent>('encounter'),
    getEntriesByType<EncounterRandomContent>('encounterrandom'),
    getEntriesByType<TownContent>('town'),
  );

  const checks: AnalysisCheck[] = [
    ...skills.flatMap((skill) =>
      analysisIssueChecks(
        `skill:${skill.id}`,
        skill.name,
        skillAllIssues(skill, sources.get(skill.id) ?? [], jobs),
        'Tagging is consistent and it is assigned to at least one source.',
      ),
    ),
    ...Object.entries(groupBy(skills, (skill) => skill.family)).flatMap(
      ([family, list]) =>
        analysisIssueChecks(
          `family:${family}`,
          `Family ${family}`,
          familyIssues(list),
          `${list.length} tier(s) are consistent.`,
        ),
    ),
    ...jobs.flatMap((job) =>
      analysisIssueChecks(
        `job:${job.id}`,
        `Job ${job.name}`,
        jobIssues(job),
        'Skill paths are ordered and usable.',
      ),
    ),
    ...monsters.flatMap((monster) =>
      analysisIssueChecks(
        `monster:${monster.id}`,
        `Monster ${monster.name}`,
        monsterIssues(monster, spawnRanges.get(monster.id)),
        'Skill list is valid and affordable.',
      ),
    ),
    ...getEntriesByType<StatusEffectContent>('statuseffect').flatMap((effect) =>
      analysisIssueChecks(
        `statuseffect:${effect.id}`,
        `Status effect ${effect.name}`,
        statusEffectDamageTextIssues(effect),
        'Damage messages name the element.',
      ),
    ),
    ...unresolvedReferenceIssues(references).map(({ label, issue }, i) =>
      analysisIssueCheck(`reference:${i}`, label, issue),
    ),
  ];

  return {
    checks,
    tables: params['expanded'] ? [inventoryTable(skills, sources)] : undefined,
    summary: summarize(checks, skills.length),
  };
}
