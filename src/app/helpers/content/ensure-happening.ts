import { ensureArray } from '@helpers/content/ensure-helpers-core';
import { ensureTaskRequirement } from '@helpers/content/ensure-task';
import { isTaskRequirementCounter } from '@helpers/task/task';
import type {
  EncounterId,
  ExchangeNodeId,
  HappeningCondition,
  HappeningContent,
  HappeningId,
  ItemId,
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
    case 'OwnItem':
      return {
        kind: 'OwnItem',
        itemId: id<ItemId>('itemId'),
        quantity: (condition['quantity'] as number | undefined) ?? 1,
      };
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
    rarity: happening.rarity ?? 'Common',
    sprite: happening.sprite ?? '',
    kind: happening.kind ?? 'Fight',
    exchangeNodeId: happening.exchangeNodeId ?? ('UNKNOWN' as ExchangeNodeId),
    spritesheet: happening.spritesheet ?? 'monster',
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
    onResolve: happening.onResolve ?? 'Remove',
    announcement: happening.announcement ?? '',
    leaveMessage: happening.leaveMessage ?? '',
  };
}
