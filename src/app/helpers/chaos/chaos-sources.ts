import { gatherResultsForRun } from '@helpers/chaos/chaos-gather-run';
import {
  chaosCollectibleOrigin,
  chaosEquipmentOrigin,
  chaosIsActive,
  chaosItemOrigin,
} from '@helpers/chaos/chaos-ids';
import { getEntriesByType } from '@helpers/content/content';
import {
  baseContentSources,
  nodeSource,
  sourceTargetKey,
  sourceUniqueKey,
} from '@helpers/item/content-sources';
import { chaosState } from '@helpers/state-game';
import type {
  CollectibleSource,
  GameStateChaos,
  GatheringContent,
  SourceTarget,
} from '@interfaces';
import { uniqBy } from 'es-toolkit/compat';
import { isDraft } from 'immer';

const runSources = new WeakMap<
  GameStateChaos,
  Map<string, CollectibleSource[]>
>();

// The content target whose rows hand out this target in this run.
function originTarget(target: SourceTarget): SourceTarget {
  if ('itemId' in target) return { itemId: chaosItemOrigin(target.itemId) };
  if ('equipmentId' in target) {
    return { equipmentId: chaosEquipmentOrigin(target.equipmentId) };
  }
  if ('collectibleId' in target) {
    return { collectibleId: chaosCollectibleOrigin(target.collectibleId) };
  }
  return target;
}

function isGatherSource(
  source: CollectibleSource,
  gatherNames: Set<string>,
): boolean {
  return source.type === 'node' && gatherNames.has(source.name);
}

// Fights, monster drops, caravans and raids are the rows the drop and key shuffles redirect.
function isShuffledSource(
  source: CollectibleSource,
  gatherNames: Set<string>,
): boolean {
  if (source.type === 'node') {
    return !source.requires && !gatherNames.has(source.name);
  }
  return (
    source.type === 'monster' ||
    source.type === 'trader' ||
    source.type === 'raid'
  );
}

function gatherSourcesForRun(
  target: SourceTarget,
  gatherings: GatheringContent[],
): CollectibleSource[] {
  if (!('itemId' in target)) return [];
  return gatherings
    .filter((gathering) =>
      gatherResultsForRun(gathering).some((result) =>
        result.items.some((item) => item.itemId === target.itemId),
      ),
    )
    .map(nodeSource);
}

function buildSourcesForRun(target: SourceTarget): CollectibleSource[] {
  const gatherings = getEntriesByType<GatheringContent>('gathering');
  const gatherNames = new Set(gatherings.map((gathering) => gathering.name));
  return uniqBy(
    [
      ...baseContentSources(originTarget(target)).filter((source) =>
        isShuffledSource(source, gatherNames),
      ),
      ...gatherSourcesForRun(target, gatherings),
      ...baseContentSources(target).filter(
        (source) =>
          !isShuffledSource(source, gatherNames) &&
          !isGatherSource(source, gatherNames),
      ),
    ],
    sourceUniqueKey,
  );
}

// Where this run hands the target out; without chaos, the content sources themselves.
export function contentSourcesForRun(
  target: SourceTarget,
): CollectibleSource[] {
  if (!chaosIsActive()) return baseContentSources(target);

  const chaos = chaosState();
  if (isDraft(chaos)) return buildSourcesForRun(target);

  const cache = runSources.get(chaos) ?? new Map<string, CollectibleSource[]>();
  runSources.set(chaos, cache);
  const key = sourceTargetKey(target);
  const cached = cache.get(key);
  if (cached) return cached;

  const sources = buildSourcesForRun(target);
  cache.set(key, sources);
  return sources;
}
