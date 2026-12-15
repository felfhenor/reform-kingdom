import { allContentById, getEntry } from '@helpers/content/content';
import { contentRefsOf } from '@helpers/content/content-refs';
import { baseContentSources } from '@helpers/item/content-sources';
import {
  isPostFelHappeningEncounter,
  isPostFelNodeContent,
} from '@helpers/lore/post-fel';
import type {
  AnalysisCheck,
  AnalysisRunResult,
  EncounterRandomContent,
  IsContentItem,
  MonsterContent,
  PostFelContentEntry,
  SourceKey,
  SourceTarget,
  TownContent,
} from '@interfaces';
import { omit, uniq } from 'es-toolkit/compat';

// Achievement counters scan these in full, so a post-Fel one could never be finished before Fel.
const NEVER_POST_FEL_TYPES = ['shrine', 'outpost', 'town', 'trainer'];

function isPostFelEntry(entry: PostFelContentEntry): boolean {
  return (
    !!entry.postFel ||
    isPostFelNodeContent(entry) ||
    isPostFelHappeningEncounter(entry)
  );
}

function isPostFelId(id: string): boolean {
  const entry = getEntry<PostFelContentEntry>(id);
  return !!entry && isPostFelEntry(entry);
}

// Slots filtered at runtime until Fel falls, so they may name post-Fel content.
function withoutRevealGatedSlots(
  entry: PostFelContentEntry,
): Record<string, unknown> {
  const copy = structuredClone(entry) as Record<string, unknown>;
  delete copy['invisibleUntilCollectibleIdsFound'];
  delete copy['creaturePool'];
  if (entry.__type === 'exchangenode') {
    copy['exchanges'] = (copy['exchanges'] as Record<string, unknown>[]).map(
      (exchange) => omit(exchange, ['output']),
    );
  }
  if (entry.__type === 'town') {
    const town = copy as unknown as TownContent;
    town.defense.assaulter.monsterIds = [];
  }
  return copy;
}

function postFelRefNames(
  entry: PostFelContentEntry,
  types: string[],
): string[] {
  const refs = contentRefsOf(withoutRevealGatedSlots(entry), types);
  return uniq(
    refs
      .filter((ref) => isPostFelId(ref.name))
      .map((ref) => getEntry<IsContentItem>(ref.name)?.name ?? ref.name),
  );
}

function preFelMonsterCount(monsterIds: string[]): number {
  return monsterIds.filter(
    (id) => !getEntry<MonsterContent>(id)?.postFel && !!getEntry(id),
  ).length;
}

function poolIssue(entry: PostFelContentEntry): string | undefined {
  if (entry.__type === 'encounterrandom') {
    const pool = (entry as unknown as EncounterRandomContent).creaturePool;
    if (preFelMonsterCount(pool.map((row) => row.monsterId)) === 0)
      return 'its creature pool has no pre-Fel monster';
  }
  if (entry.__type === 'town') {
    const ids = (entry as unknown as TownContent).defense.assaulter.monsterIds;
    if (ids.length > 0 && preFelMonsterCount(ids) === 0)
      return 'its raid assaulters have no pre-Fel monster';
  }
  return undefined;
}

const SOURCE_KEY_BY_TYPE: Record<string, SourceKey> = {
  item: 'itemId',
  equipment: 'equipmentId',
  recipe: 'recipeId',
  collectible: 'collectibleId',
};

// Its only sources reveal after Fel, so it has to be post-Fel too or Remembrance counts it.
function sourceIssue(entry: PostFelContentEntry): string | undefined {
  const key = SOURCE_KEY_BY_TYPE[entry.__type];
  if (!key) return undefined;
  const sources = baseContentSources({ [key]: entry.id } as SourceTarget);
  return sources.length > 0 && sources.every((source) => source.postFel)
    ? 'only comes from post-Fel sources'
    : undefined;
}

function entryIssues(entry: PostFelContentEntry, types: string[]): string[] {
  if (isPostFelEntry(entry)) {
    return NEVER_POST_FEL_TYPES.includes(entry.__type)
      ? [`${entry.__type} content can't be post-Fel`]
      : [];
  }
  const names = postFelRefNames(entry, types);
  return [
    ...(names.length > 0 ? [`references post-Fel ${names.join(', ')}`] : []),
    ...[poolIssue(entry), sourceIssue(entry)].filter(
      (issue) => issue !== undefined,
    ),
  ];
}

function entryCheck(
  entry: PostFelContentEntry,
  types: string[],
): AnalysisCheck {
  const issues = entryIssues(entry, types);
  return {
    id: `postfel:${entry.id}`,
    label: `${entry.__type}: ${entry.name}`,
    status: issues.length === 0 ? 'pass' : 'fail',
    message:
      issues.length === 0
        ? `${entry.name} keeps the post-Fel boundary.`
        : `${entry.name}: ${issues.join('; ')}.`,
  };
}

export function runPostFelAnalysis(): AnalysisRunResult {
  const entries = [...allContentById().values()] as PostFelContentEntry[];
  const types = uniq(entries.map((entry) => entry.__type));
  const checks = entries.map((entry) => entryCheck(entry, types));
  const failures = checks.filter((check) => check.status === 'fail');

  return {
    checks: failures.length > 0 ? failures : checks.slice(0, 1),
    summary:
      failures.length === 0
        ? `Pre-Fel content never reaches post-Fel content (${entries.length} entries checked).`
        : `${failures.length} entr(ies) cross the post-Fel boundary.`,
  };
}
