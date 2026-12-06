import { getEntriesByType, getEntry } from '@helpers/content/content';
import type {
  CollectibleSource,
  EncounterContent,
  EquipmentId,
  ExchangeNodeContent,
  HappeningActive,
  HappeningContent,
  WorldNodeType,
} from '@interfaces';

export function happeningsAll(): HappeningContent[] {
  return getEntriesByType<HappeningContent>('happening');
}

export function isHappeningHiddenSource(source: CollectibleSource): boolean {
  return (
    source.type === 'node' &&
    happeningsAll().some(
      (happening) => happening.hideRewards && happening.name === source.name,
    )
  );
}

export function isHappeningMerchantNode(exchangeNodeId: string): boolean {
  return happeningsAll().some(
    (happening) =>
      happening.kind === 'Exchange' &&
      happening.exchangeNodeId === exchangeNodeId,
  );
}

// Each run rolls only one result per choice, so these sit outside Remembrance.
export function happeningChoiceEquipmentIds(): Set<EquipmentId> {
  return new Set(
    happeningsAll().flatMap((happening) =>
      happening.options.flatMap((option) =>
        option.results.flatMap((result) =>
          result.rewards.flatMap((reward) =>
            reward.kind === 'Equipment' ? [reward.equipmentId] : [],
          ),
        ),
      ),
    ),
  );
}

// Exchange happenings are exchanges too, so an edict removing exchanges removes them.
export function isHappeningRemovedBy(
  removed: Partial<Record<WorldNodeType, boolean>>,
  happening: HappeningContent,
): boolean {
  return (
    !!removed.RandomEvent ||
    (happening.kind === 'Exchange' && !!removed.ExchangeNode)
  );
}

// The name its rewards are listed under as a source.
function happeningSourceName(happening: HappeningContent): string | undefined {
  switch (happening.kind) {
    case 'Fight':
      return getEntry<EncounterContent>(happening.encounterId)?.name;
    case 'Exchange':
      return getEntry<ExchangeNodeContent>(happening.exchangeNodeId)?.name;
    case 'Choice':
      return happening.name;
  }
}

// A source only happenings give is gone once every happening giving it is removed.
export function isHappeningSourceRemoved(
  removed: Partial<Record<WorldNodeType, boolean>>,
  sourceName: string,
): boolean {
  const givers = happeningsAll().filter(
    (happening) => happeningSourceName(happening) === sourceName,
  );
  return (
    givers.length > 0 &&
    givers.every((happening) => isHappeningRemovedBy(removed, happening))
  );
}

export function isHappeningTriggered(happening: HappeningContent): boolean {
  return happening.spawnConditions.length > 0;
}

export function isHappeningTimed(happening: HappeningContent): boolean {
  return !isHappeningTriggered(happening) && !happening.firstVisit;
}

// Undefined for a happening that stays until resolved.
export function happeningTicksLeft(
  happening: HappeningContent,
  active: HappeningActive,
  now: number,
): number | undefined {
  if (happening.lifetime <= 0) return undefined;
  return Math.max(0, active.spawnedAtTick + happening.lifetime - now);
}
