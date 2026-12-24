import { getEntriesByType, getEntry } from '@helpers/content/content';
import { analysisFail, analysisWarn } from '@helpers/debug/analysis-utils';
import { happeningsAll } from '@helpers/happening/happening-content';
import type {
  AnalysisIssue,
  CollectibleGateContent,
  DroppedReward,
  GlobalEffectContent,
  HappeningChoiceResult,
  HappeningContent,
  HappeningId,
} from '@interfaces';
import { countBy, max, uniq } from 'es-toolkit/compat';

function choiceResults(happening: HappeningContent): HappeningChoiceResult[] {
  return happening.kind === 'Choice'
    ? happening.options.flatMap((option) => option.results)
    : [];
}

function choiceFightTargetIds(): HappeningId[] {
  return happeningsAll()
    .flatMap(choiceResults)
    .map((result) => result.happeningId)
    .filter((id): id is HappeningId => id !== '');
}

// Swapped in by a choice instead of placed, so it has no maps of its own.
export function isChoiceFightTarget(happening: HappeningContent): boolean {
  return choiceFightTargetIds().includes(happening.id);
}

// Choice rewards always roll at level 1.
function rewardProblem(reward: DroppedReward): string | undefined {
  const scales =
    (reward.minLevel ?? 0) > 1 ||
    (reward.kind === 'Item' && (reward.bonusPerLevel ?? 0) !== 0);
  return scales
    ? 'a choice reward uses minLevel or bonusPerLevel, but choices roll at level 1'
    : undefined;
}

function fightTargetProblems(id: HappeningId): string[] {
  const target = getEntry<HappeningContent>(id);
  if (target?.__type !== 'happening') return [`happening "${id}" not found`];

  return [
    target.kind === 'Fight' ? undefined : `${target.name} is not a Fight`,
    target.maps.length > 0 ? `${target.name} has maps` : undefined,
    target.unlockConditions.length + target.spawnConditions.length > 0
      ? `${target.name} has conditions`
      : undefined,
    target.lifetime > 0 && target.onExpire === 'ReturnToPool'
      ? `${target.name} returns to the pool`
      : undefined,
  ].filter((problem) => problem !== undefined);
}

function resultProblems(
  choice: HappeningContent,
  result: HappeningChoiceResult,
): string[] {
  const fightOnly =
    result.happeningId !== '' &&
    result.rewards.length +
      result.globalEffects.length +
      result.setFlags.length +
      result.removeHappeningIds.length >
      0;

  return [
    result.weight > 0 ? undefined : 'a result has no weight',
    fightOnly
      ? 'a fight result also grants things, which fleeing would keep'
      : undefined,
    ...result.rewards.map(rewardProblem),
    ...result.globalEffects.map(({ globalEffectId, duration }) =>
      getEntry<GlobalEffectContent>(globalEffectId) && duration > 0
        ? undefined
        : `global effect "${globalEffectId}" needs real content and a duration`,
    ),
    ...result.removeHappeningIds.map((id) =>
      getEntry<HappeningContent>(id)
        ? undefined
        : `happening "${id}" not found`,
    ),
    ...(result.happeningId ? fightTargetProblems(result.happeningId) : []),
  ].filter((problem) => problem !== undefined);
}

function resultClearedFlags(
  choice: HappeningContent,
  result: HappeningChoiceResult,
): string[] {
  return [
    ...choice.clearFlags,
    ...result.removeHappeningIds.flatMap(
      (id) => getEntry<HappeningContent>(id)?.clearFlags ?? [],
    ),
  ];
}

// A repeatable choice can't come back while its own buff or debuff is still running.
function cooldownProblem(happening: HappeningContent): string | undefined {
  const longest =
    max(
      choiceResults(happening).flatMap((result) =>
        result.globalEffects.map((effect) => effect.duration),
      ),
    ) ?? 0;
  return happening.onResolve === 'ReturnToPool' &&
    happening.poolCooldown < longest
    ? `poolCooldown ${happening.poolCooldown} is shorter than its longest effect (${longest})`
    : undefined;
}

export function choiceProblems(happening: HappeningContent): string[] {
  if (happening.kind !== 'Choice') return [];

  return [
    happening.description === '' ? 'it has no description' : undefined,
    happening.prompt === '' ? 'it has no prompt' : undefined,
    happening.options.length === 0 ? 'it has no options' : undefined,
    ...happening.options.map((option) =>
      option.results.length === 0
        ? `"${option.name}" has no results`
        : undefined,
    ),
    ...choiceResults(happening).flatMap((result) =>
      resultProblems(happening, result),
    ),
    choiceResults(happening).some((result) =>
      result.removeHappeningIds.includes(happening.id),
    )
      ? 'a result removes the choice itself, so it never resolves'
      : undefined,
    choiceResults(happening).some((result) =>
      result.setFlags.some((flag) =>
        resultClearedFlags(happening, result).includes(flag),
      ),
    )
      ? 'a result sets a flag that it or the choice clears in the same write'
      : undefined,
    cooldownProblem(happening),
  ].filter((problem) => problem !== undefined);
}

function gateFlagsRead(): string[] {
  return getEntriesByType<CollectibleGateContent>('collectiblegate').flatMap(
    (gate) => (gate.blockedBy ?? []).map(({ flag }) => flag),
  );
}

function flagsRead(): string[] {
  const happeningFlags = happeningsAll().flatMap((happening) =>
    [...happening.unlockConditions, ...happening.spawnConditions].flatMap(
      (condition) =>
        condition.kind === 'HappeningFlag' ? [condition.flag] : [],
    ),
  );
  return [...happeningFlags, ...gateFlagsRead()];
}

export function choiceWorldIssues(): AnalysisIssue[] {
  const set = uniq(
    happeningsAll()
      .flatMap(choiceResults)
      .flatMap((result) => result.setFlags),
  );
  const read = uniq(flagsRead());
  const cleared = uniq(happeningsAll().flatMap((h) => h.clearFlags));
  const targetUses = countBy(choiceFightTargetIds());

  return [
    ...read
      .filter((flag) => !set.includes(flag))
      .map((flag) => analysisFail(`flag "${flag}" is never set`)),
    ...set
      .filter((flag) => !read.includes(flag))
      .map((flag) => analysisWarn(`flag "${flag}" is never read`)),
    ...cleared
      .filter((flag) => !set.includes(flag))
      .map((flag) => analysisFail(`cleared flag "${flag}" is never set`)),
    ...Object.entries(targetUses)
      .filter(([, uses]) => uses > 1)
      .map(([id]) =>
        analysisFail(
          `fight "${getEntry<HappeningContent>(id)?.name ?? id}" is the target of more than one choice result`,
        ),
      ),
  ];
}
