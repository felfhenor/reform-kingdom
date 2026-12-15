/**
 * Single entrypoint for every content-validation check. Replaces the old
 * `concurrently`-driven fan-out across 16 separate `validate:x` npm scripts
 * (each its own ts-node process re-loading compiled content from disk) with
 * one process that loads it once and runs every check in-process.
 */

import { runAchievementsAnalysis } from '@helpers/debug/analysis-achievements';
import { runAffixesAnalysis } from '@helpers/debug/analysis-affixes';
import { runChaosAnalysis } from '@helpers/debug/analysis-chaos';
import { runCollectibleGatesAnalysis } from '@helpers/debug/analysis-collectiblegates';
import { runCommissionRewardsAnalysis } from '@helpers/debug/analysis-commissionrewards';
import { runCommissionUsageAnalysis } from '@helpers/debug/analysis-commissionusage';
import { runCompletionRewardsAnalysis } from '@helpers/debug/analysis-completionrewards';
import { runExchangeNodesAnalysis } from '@helpers/debug/analysis-exchangenodes';
import { runFieldNodesAnalysis } from '@helpers/debug/analysis-fieldnodes';
import { runGatherDevelopmentLevelsAnalysis } from '@helpers/debug/analysis-gatherdevelopmentlevels';
import { runJobAbilitiesAnalysis } from '@helpers/debug/analysis-jobabilities';
import { runJobStarterAnalysis } from '@helpers/debug/analysis-jobstarter';
import { runMonsterDropsAnalysis } from '@helpers/debug/analysis-monsterdrops';
import { runNodeBackgroundsAnalysis } from '@helpers/debug/analysis-nodebackgrounds';
import { runNodeDevelopmentTimesAnalysis } from '@helpers/debug/analysis-nodedevelopmenttimes';
import { runNodeNamesAnalysis } from '@helpers/debug/analysis-nodenames';
import { runNodeSpritesAnalysis } from '@helpers/debug/analysis-nodesprites';
import { runNodeTypesAnalysis } from '@helpers/debug/analysis-nodetypes';
import { runObtainabilityAnalysis } from '@helpers/debug/analysis-obtainability';
import { runOutpostsAnalysis } from '@helpers/debug/analysis-outposts';
import { runRecipeIngredientOrderAnalysis } from '@helpers/debug/analysis-recipeingredientorder';
import { runRecipeNamesAnalysis } from '@helpers/debug/analysis-recipenames';
import { runRecipeRewardsAnalysis } from '@helpers/debug/analysis-reciperewards';
import { runRegionsAnalysis } from '@helpers/debug/analysis-regions';
import { runHappeningsAnalysis } from '@helpers/debug/analysis-happenings';
import { runRumorsAnalysis } from '@helpers/debug/analysis-rumors';
import { runShrinesAnalysis } from '@helpers/debug/analysis-shrines';
import { runSkillBonusesAnalysis } from '@helpers/debug/analysis-skillbonuses';
import { runSkillsAnalysis } from '@helpers/debug/analysis-skills';
import { runSkillTreesAnalysis } from '@helpers/debug/analysis-skilltrees';
import { runSpritesAnalysis } from '@helpers/debug/analysis-sprites';
import { runTasksAnalysis } from '@helpers/debug/analysis-tasks';
import { runPostFelAnalysis } from '@helpers/debug/analysis-post-fel';
import { runTeleportNodesAnalysis } from '@helpers/debug/analysis-teleportnodes';
import { runTownMaterialThresholdsAnalysis } from '@helpers/debug/analysis-townmaterialthresholds';
import { runTradeskillXpGapsAnalysis } from '@helpers/debug/analysis-tradeskillxpgaps';
import { runTrainersAnalysis } from '@helpers/debug/analysis-trainers';
import type { AnalysisRunResult } from '@interfaces';
import fs from 'fs-extra';

import { loadCompiledContentFromDisk } from './debug/load-compiled-content';
import { runNodeBackgroundFileValidation } from './debug/node-background-file-validation';
import { printAnalysisResult, STATUS_ICON } from './debug/run-analysis-cli';
import { runSchemaValidation } from './debug/schema-validation';
import { runUnusedSpriteValidation } from './debug/unused-sprite-validation';
import { DEMO_UNOBTAINABLE_FILE } from './demo-content';

const ANALYSIS_CHECKS: Array<{ title: string; run: () => AnalysisRunResult }> =
  [
    { title: 'validate:fieldnodes', run: runFieldNodesAnalysis },
    { title: 'validate:teleportnodes', run: runTeleportNodesAnalysis },
    { title: 'validate:nodenames', run: runNodeNamesAnalysis },
    { title: 'validate:nodetypes', run: runNodeTypesAnalysis },
    { title: 'validate:completionrewards', run: runCompletionRewardsAnalysis },
    { title: 'validate:reciperewards', run: runRecipeRewardsAnalysis },
    { title: 'validate:recipenames', run: runRecipeNamesAnalysis },
    { title: 'validate:obtainability', run: runObtainabilityAnalysis },
    { title: 'validate:tradeskillxpgaps', run: runTradeskillXpGapsAnalysis },
    {
      title: 'validate:recipeingredientorder',
      run: runRecipeIngredientOrderAnalysis,
    },
    { title: 'validate:sprites', run: runSpritesAnalysis },
    { title: 'validate:nodesprites', run: runNodeSpritesAnalysis },
    { title: 'validate:commissionusage', run: runCommissionUsageAnalysis },
    { title: 'validate:commissionrewards', run: runCommissionRewardsAnalysis },
    {
      title: 'validate:gatherdevelopmentlevels',
      run: runGatherDevelopmentLevelsAnalysis,
    },
    {
      title: 'validate:townmaterialthresholds',
      run: runTownMaterialThresholdsAnalysis,
    },
    { title: 'validate:shrines', run: runShrinesAnalysis },
    { title: 'validate:rumors', run: runRumorsAnalysis },
    { title: 'validate:happenings', run: runHappeningsAnalysis },
    { title: 'validate:regions', run: runRegionsAnalysis },
    {
      title: 'validate:nodebackgrounds',
      run: runNodeBackgroundsAnalysis,
    },
    { title: 'validate:outposts', run: runOutpostsAnalysis },
    {
      title: 'validate:nodedevelopmenttimes',
      run: runNodeDevelopmentTimesAnalysis,
    },
    { title: 'validate:exchangenodes', run: runExchangeNodesAnalysis },
    { title: 'validate:collectiblegates', run: runCollectibleGatesAnalysis },
    { title: 'validate:chaos', run: runChaosAnalysis },
    { title: 'validate:trainers', run: runTrainersAnalysis },
    { title: 'validate:tasks', run: runTasksAnalysis },
    { title: 'validate:skills', run: runSkillsAnalysis },
    { title: 'validate:skillbonuses', run: runSkillBonusesAnalysis },
    { title: 'validate:jobabilities', run: runJobAbilitiesAnalysis },
    { title: 'validate:skilltrees', run: runSkillTreesAnalysis },
    { title: 'validate:jobstarter', run: runJobStarterAnalysis },
    { title: 'validate:affixes', run: runAffixesAnalysis },
    { title: 'validate:monsterdrops', run: runMonsterDropsAnalysis },
    { title: 'validate:achievements', run: runAchievementsAnalysis },
    { title: 'validate:felstage', run: runPostFelAnalysis },
  ];

const isDemo = process.argv.includes('--demo');
const demoUnobtainable = new Set<string>(
  isDemo ? fs.readJsonSync(DEMO_UNOBTAINABLE_FILE) : [],
);

// Demo exits lead to maps it doesn't ship, affixes can outlive the gear it ships, and kept, gate and sealed names stay in unreachable.
function isExpectedInDemo(
  title: string,
  check: { label?: string; message: string },
): boolean {
  return (
    (title === 'validate:teleportnodes' &&
      check.message.includes("does not match any teleport node's")) ||
    (title === 'validate:affixes' &&
      (check.message.includes('no obtainable gear matches') ||
        check.message.includes('no equipment lists it in fixedAffixIds'))) ||
    ((title === 'validate:obtainability' ||
      title === 'validate:exchangenodes') &&
      demoUnobtainable.has(check.label ?? ''))
  );
}

function printFinalSummary(
  problems: Array<{ status: string; message: string }>,
): void {
  console.log('\n=== validate summary ===');
  problems.forEach(({ status, message }) =>
    console.log(`  ${STATUS_ICON[status]} ${message}`),
  );
}

async function main(): Promise<void> {
  const problems: Array<{ status: string; message: string }> = [];

  try {
    loadCompiledContentFromDisk();
  } catch (err) {
    console.error(
      `[validate] FATAL: ${err instanceof Error ? err.message : err}`,
    );
    process.exit(1);
  }

  ANALYSIS_CHECKS.forEach(({ title, run }) => {
    const result = run();
    printAnalysisResult(title, result, { strict: false });
    result.checks
      .filter((check) => check.status === 'fail' || check.status === 'warning')
      .filter((check) => !isDemo || !isExpectedInDemo(title, check))
      .forEach((check) =>
        problems.push({
          status: check.status,
          message: `[${title}] ${check.message}`,
        }),
      );
  });

  const fileProblems = [
    ...(await runSchemaValidation()),
    ...(await runUnusedSpriteValidation()),
    ...(await runNodeBackgroundFileValidation()),
  ];
  fileProblems.forEach((message) => problems.push({ status: 'fail', message }));

  printFinalSummary(problems);

  if (problems.some((problem) => problem.status === 'fail')) {
    console.error(
      `\n[validate] ${STATUS_ICON['fail']} FAILED: one or more checks reported problems above.`,
    );
    process.exit(1);
  }

  console.log('\n[validate] PASSED: all checks succeeded.');
}

main();
