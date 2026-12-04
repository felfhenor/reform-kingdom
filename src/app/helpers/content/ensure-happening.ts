import { ensureArray } from '@helpers/content/ensure-helpers-core';
import { ensureTaskRequirement } from '@helpers/content/ensure-task';
import { isTaskRequirementCounter } from '@helpers/task/task';
import type {
  EncounterId,
  HappeningCondition,
  HappeningContent,
  HappeningId,
  RegionId,
} from '@interfaces';

// Counter task kinds have no state to check, so they fall back to a map that can't exist and validation flags them.
export function ensureHappeningCondition(
  condition: Record<string, unknown> = {},
): HappeningCondition {
  const id = <T>(key: string) => (condition[key] ?? 'UNKNOWN') as T;

  switch (condition['kind']) {
    case 'ClearNode':
      return { kind: 'ClearNode', nodeName: id<string>('nodeName') };
    case 'SealRegion':
      return { kind: 'SealRegion', regionId: id<RegionId>('regionId') };
    case 'VisitMap':
      return { kind: 'VisitMap', mapName: id<string>('mapName') };
    case 'ResolveHappening':
      return {
        kind: 'ResolveHappening',
        happeningId: id<HappeningId>('happeningId'),
      };
  }

  const requirement = ensureTaskRequirement(condition);
  return isTaskRequirementCounter(requirement)
    ? { kind: 'VisitMap', mapName: 'UNKNOWN' }
    : requirement;
}

export function ensureHappening(
  happening: Partial<HappeningContent>,
): Required<HappeningContent> {
  return {
    id: happening.id ?? ('UNKNOWN' as HappeningId),
    name: happening.name ?? 'UNKNOWN',
    __type: 'happening',
    description: happening.description ?? '',
    rarity: happening.rarity ?? 'Common',
    sprite: happening.sprite ?? '',
    kind: happening.kind ?? 'Fight',
    encounterId: happening.encounterId ?? ('UNKNOWN' as EncounterId),
    maps: happening.maps ?? [],
    slotNames: happening.slotNames ?? [],
    firstVisit: happening.firstVisit ?? false,
    unlockConditions: ensureArray(
      happening.unlockConditions,
      ensureHappeningCondition,
    ),
    spawnConditions: ensureArray(
      happening.spawnConditions,
      ensureHappeningCondition,
    ),
    lifetime: happening.lifetime ?? 0,
    onExpire: happening.onExpire ?? 'Remove',
    announcement: happening.announcement ?? '',
  };
}
