import {
  ensureArray,
  ensureCostItem,
} from '@helpers/content/ensure-helpers-core';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import { ensureTaskRequirement } from '@helpers/content/ensure-task';
import { isTaskRequirementCounter } from '@helpers/task/task';
import type {
  EncounterId,
  ExchangeNodeId,
  GlobalEffectId,
  HappeningChoiceGlobalEffect,
  HappeningChoiceOption,
  HappeningChoiceResult,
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
    case 'HappeningFlag':
      return { kind: 'HappeningFlag', flag: id<string>('flag') };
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

function ensureChoiceGlobalEffect(
  effect: Partial<HappeningChoiceGlobalEffect> = {},
): HappeningChoiceGlobalEffect {
  return {
    globalEffectId: effect.globalEffectId ?? ('UNKNOWN' as GlobalEffectId),
    duration: effect.duration ?? 0,
  };
}

function ensureChoiceResult(
  result: Partial<HappeningChoiceResult> = {},
): HappeningChoiceResult {
  return {
    weight: result.weight ?? 1,
    description: result.description ?? '',
    rewards: ensureArray(result.rewards, ensureDroppedReward),
    globalEffects: ensureArray(result.globalEffects, ensureChoiceGlobalEffect),
    setFlags: result.setFlags ?? [],
    removeHappeningIds: result.removeHappeningIds ?? [],
    happeningId: result.happeningId ?? '',
  };
}

function ensureChoiceOption(
  option: Partial<HappeningChoiceOption> = {},
): HappeningChoiceOption {
  return {
    name: option.name ?? '',
    costs: ensureArray(option.costs, ensureCostItem),
    results: ensureArray(option.results, ensureChoiceResult),
  };
}

export function ensureHappening(
  happening: Partial<HappeningContent>,
): Required<HappeningContent> {
  return {
    id: happening.id ?? ('UNKNOWN' as HappeningId),
    name: happening.name ?? 'UNKNOWN',
    __type: 'happening',
    postFel: happening.postFel ?? false,
    rarity: happening.rarity ?? 'Common',
    sprite: happening.sprite ?? '',
    kind: happening.kind ?? 'Fight',
    exchangeNodeId: happening.exchangeNodeId ?? ('UNKNOWN' as ExchangeNodeId),
    description: happening.description ?? '',
    prompt: happening.prompt ?? '',
    options: ensureArray(happening.options, ensureChoiceOption),
    spritesheet: happening.spritesheet ?? 'monster',
    encounterId: happening.encounterId ?? ('UNKNOWN' as EncounterId),
    maps: happening.maps ?? [],
    slotNames: happening.slotNames ?? [],
    preferredTag: happening.preferredTag ?? '',
    firstVisit: happening.firstVisit ?? false,
    unlockConditions: ensureArray(
      happening.unlockConditions,
      ensureHappeningCondition,
    ),
    spawnConditions: ensureArray(
      happening.spawnConditions,
      ensureHappeningCondition,
    ),
    spawnInPlace: happening.spawnInPlace ?? false,
    lifetime: happening.lifetime ?? 0,
    onExpire: happening.onExpire ?? 'Remove',
    clearFlags: happening.clearFlags ?? [],
    poolCooldown: happening.poolCooldown ?? 0,
    hideRewards: happening.hideRewards ?? false,
    onResolve: happening.onResolve ?? 'Remove',
    announcement: happening.announcement ?? '',
    leaveMessage: happening.leaveMessage ?? '',
  };
}
