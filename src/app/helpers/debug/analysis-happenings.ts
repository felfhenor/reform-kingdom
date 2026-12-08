import {
  allContentById,
  getEntriesByType,
  getEntry,
} from '@helpers/content/content';
import { contentRefsOf } from '@helpers/content/content-refs';
import {
  choiceProblems,
  choiceWorldIssues,
  isChoiceFightTarget,
} from '@helpers/debug/analysis-happenings-choice';
import {
  analysisFail,
  analysisIssueChecks,
  analysisWarn,
} from '@helpers/debug/analysis-utils';
import {
  happeningsAll,
  isHappeningTriggered,
} from '@helpers/happening/happening-content';
import { happeningSlotTags } from '@helpers/happening/happening-slot';
import { regionForMap, regionSealedBy } from '@helpers/lore/region-intro';
import { allMaps } from '@helpers/maps';
import { findInMapPath, tileIsOnPath } from '@helpers/pathfinding/pathfinding';
import {
  worldNodeByName,
  worldNodeLookup,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type {
  AnalysisCheck,
  AnalysisIssue,
  AnalysisRunResult,
  EncounterContent,
  ExchangeNodeContent,
  HappeningCondition,
  HappeningContent,
  HappeningSlotTag,
  IsContentItem,
  ItemContent,
  RegionContent,
  TaskContent,
  WorldNodeEntry,
} from '@interfaces';
import { HAPPENING_SLOT_TAGS } from '@interfaces';
import { uniq } from 'es-toolkit/compat';

function slotsOn(mapName: string): string[] {
  return worldNodesOfType('RandomEvent')
    .filter((entry) => entry.mapName === mapName)
    .map((entry) => entry.nodeName);
}

function conditionProblem(condition: HappeningCondition): string | undefined {
  switch (condition.kind) {
    case 'ClearNode':
      return worldNodeByName(condition.nodeName)?.nodeData.type ===
        'ExploreNode'
        ? undefined
        : `ClearNode "${condition.nodeName}" is not an ExploreNode`;
    case 'SealRegion':
      return getEntry<RegionContent>(condition.regionId)
        ? undefined
        : `region "${condition.regionId}" does not exist`;
    case 'VisitMap':
      return allMaps().has(condition.mapName)
        ? undefined
        : `VisitMap "${condition.mapName}" is not a map (counter task kinds can't be conditions)`;
    case 'HappeningFlag':
      return condition.flag === '' ? 'a HappeningFlag has no flag' : undefined;
    case 'ResolveHappening':
      return getEntry<HappeningContent>(condition.happeningId)
        ? undefined
        : `happening "${condition.happeningId}" does not exist`;
    case 'OwnItem':
      return getEntry<ItemContent>(condition.itemId)?.__type === 'item' &&
        condition.quantity > 0
        ? undefined
        : `OwnItem "${condition.itemId}" needs a real item and a positive quantity`;
    default:
      return undefined;
  }
}

function encounterProblems(happening: HappeningContent): string[] {
  if (happening.kind !== 'Fight') return [];
  const encounter = getEntry<EncounterContent>(happening.encounterId);
  if (!encounter) return [`encounter "${happening.encounterId}" not found`];

  return [
    encounter.hidden ? 'its encounter is hidden' : undefined,
    (encounter.invisibleUntilCollectibleIdsFound ?? []).length > 0
      ? 'its encounter is collectible-gated'
      : undefined,
    regionSealedBy(encounter.id) ? 'its encounter seals a region' : undefined,
    worldNodeByName(encounter.name)
      ? `its encounter is also the map node "${encounter.name}", so they share completion progress`
      : undefined,
  ].filter((problem) => problem !== undefined);
}

function exchangeProblems(happening: HappeningContent): string[] {
  if (happening.kind !== 'Exchange') return [];
  const node = getEntry<ExchangeNodeContent>(happening.exchangeNodeId);
  if (node?.__type !== 'exchangenode') {
    return [`exchangenode "${happening.exchangeNodeId}" not found`];
  }

  return [
    node.hidden ? 'its exchangenode is hidden' : undefined,
    (node.invisibleUntilCollectibleIdsFound ?? []).length > 0
      ? 'its exchangenode is collectible-gated'
      : undefined,
    node.exchanges.every((exchange) => exchange.kind === 'Collectible')
      ? 'its exchangenode only offers collectibles'
      : undefined,
  ].filter((problem) => problem !== undefined);
}

function placementProblems(happening: HappeningContent): string[] {
  const mapProblems = happening.maps.map((mapName) => {
    if (!allMaps().has(mapName)) return `map "${mapName}" does not exist`;
    return slotsOn(mapName).length === 0
      ? `map "${mapName}" has no RandomEvent slots`
      : undefined;
  });
  const slotProblems = happening.slotNames.map((slotName) =>
    happening.maps.some((mapName) => slotsOn(mapName).includes(slotName))
      ? undefined
      : `slot "${slotName}" is not a RandomEvent slot on its maps`,
  );

  const tag = happening.preferredTag;
  const tagProblem =
    tag !== '' &&
    !worldNodesOfType('RandomEvent').some(
      (entry) =>
        happening.maps.includes(entry.mapName) &&
        (happening.slotNames.length === 0 ||
          happening.slotNames.includes(entry.nodeName)) &&
        happeningSlotTags(entry).includes(tag),
    )
      ? `no slot it can use has its preferred tag ${tag}`
      : undefined;

  return [
    tagProblem,
    happening.maps.length === 0 &&
    !isChoiceFightTarget(happening) &&
    !happening.spawnInPlace
      ? 'it has no maps'
      : undefined,
    ...mapProblems,
    ...slotProblems,
  ].filter((problem) => problem !== undefined);
}

function happeningSpentItems(happening: HappeningContent): string[] {
  const node =
    happening.kind === 'Exchange'
      ? getEntry<ExchangeNodeContent>(happening.exchangeNodeId)
      : undefined;
  return [
    ...happening.options.flatMap((option) =>
      option.costs.map((cost) => cost.itemId),
    ),
    ...(node?.exchanges ?? []).flatMap((exchange) => [
      ...exchange.costs.map((cost) => cost.itemId),
      ...(exchange.kind === 'Item' ? [exchange.input.itemId] : []),
    ]),
  ];
}

// Spending the item there also removes this happening, so it's never left up without it.
function spendRemoves(
  other: HappeningContent,
  happening: HappeningContent,
  itemId: string,
): boolean {
  return (
    other.kind !== 'Exchange' &&
    other.options
      .filter((option) => option.costs.some((cost) => cost.itemId === itemId))
      .every((option) =>
        option.results.every((result) =>
          result.removeHappeningIds.includes(happening.id),
        ),
      )
  );
}

// A key item the happening spawns on stays in hand while it's up, unless another happening can spend it.
function spawnKeyItemCount(
  happening: HappeningContent,
  itemId: string,
): number {
  const spentElsewhere = happeningsAll().some(
    (other) =>
      other.id !== happening.id &&
      happeningSpentItems(other).includes(itemId) &&
      !spendRemoves(other, happening, itemId),
  );
  if (spentElsewhere) return 0;

  return Math.max(
    0,
    ...happening.spawnConditions.map((condition) =>
      condition.kind === 'OwnItem' &&
      condition.itemId === itemId &&
      getEntry<ItemContent>(itemId)?.keyItem
        ? condition.quantity
        : 0,
    ),
  );
}

function hasFreeOption(happening: HappeningContent): boolean {
  return happening.options.some(
    (option) =>
      option.costs.every(
        (cost) => cost.required <= spawnKeyItemCount(happening, cost.itemId),
      ) &&
      option.results.every((result) =>
        result.rewards.every((reward) => reward.kind !== 'Equipment'),
      ),
  );
}

// Clearing every flag it spawns on means it waits for the chain to set them again.
function clearsItsTrigger(happening: HappeningContent): boolean {
  const flags = happening.spawnConditions.flatMap((condition) =>
    condition.kind === 'HappeningFlag' ? [condition.flag] : [],
  );
  return (
    flags.length > 0 &&
    flags.every((flag) => happening.clearFlags.includes(flag))
  );
}

function happeningProblems(happening: HappeningContent): string[] {
  const timedReturn =
    happening.lifetime > 0 && happening.onExpire === 'ReturnToPool';
  const returns = timedReturn || happening.onResolve === 'ReturnToPool';

  return [
    ...encounterProblems(happening),
    ...exchangeProblems(happening),
    ...choiceProblems(happening),
    ...placementProblems(happening),
    ...[...happening.unlockConditions, ...happening.spawnConditions].map(
      conditionProblem,
    ),
    happening.sprite === '' ? 'it has no sprite' : undefined,
    happening.announcement.includes('{{ region }}')
      ? undefined
      : 'its announcement needs {{ region }} to say where it spawned',
    happening.kind === 'Choice' && worldNodeByName(happening.name)
      ? `it shares its name with the map node "${happening.name}", so it can't be told apart as a source`
      : undefined,
    happening.spawnInPlace &&
    !happening.spawnConditions.some(
      (condition) => condition.kind === 'HappeningFlag',
    )
      ? 'spawnInPlace needs a HappeningFlag spawn condition'
      : undefined,
    happening.spawnInPlace && happening.kind !== 'Choice'
      ? 'spawnInPlace is only for Choices (a fight follow-up is a choice result)'
      : undefined,
    happening.kind === 'Choice' && !hasFreeOption(happening)
      ? 'a Choice needs an option with no equipment and no costs beyond the key items it spawns on, since the party must choose'
      : undefined,
    isHappeningTriggered(happening) &&
    returns &&
    happening.poolCooldown <= 0 &&
    !clearsItsTrigger(happening)
      ? 'a triggered happening that returns to the pool respawns at once'
      : undefined,
    happening.firstVisit && isHappeningTriggered(happening)
      ? 'a first-visit happening ignores its spawn conditions'
      : undefined,
    happening.firstVisit && returns
      ? 'a first-visit happening never returns to a pool'
      : undefined,
  ].filter((problem) => problem !== undefined);
}

function checkHappening(happening: HappeningContent): AnalysisCheck {
  const problems = happeningProblems(happening);
  return {
    id: `happenings:${happening.id}`,
    label: happening.name,
    status: problems.length === 0 ? 'pass' : 'fail',
    message:
      problems.length === 0
        ? `${happening.name} is placeable.`
        : `${happening.name}: ${problems.join('; ')}.`,
  };
}

function mapIssues(mapName: string): AnalysisIssue[] {
  const cap = regionForMap(mapName)?.happeningCap ?? 0;
  const slots = slotsOn(mapName).length;
  const firstVisit = happeningsAll().filter(
    (happening) => happening.firstVisit && happening.maps.includes(mapName),
  ).length;

  return [
    slots > 0 && cap < 1
      ? analysisFail(`${mapName} has slots but no region happeningCap`)
      : undefined,
    firstVisit > 0 && (firstVisit < 2 || slots < 2 || cap < 2)
      ? analysisFail(
          `${mapName} first-visit picks need 2+ candidates (${firstVisit}), slots (${slots}) and cap (${cap})`,
        )
      : undefined,
  ].filter((issue) => issue !== undefined);
}

// Fel maps aren't walkable from the Kingdom, so a slot only needs a path from some node on its own map.
function isSlotReachable(slot: WorldNodeEntry): boolean {
  return Object.values(worldNodeLookup().byName).some(
    (entry) =>
      entry.mapName === slot.mapName &&
      entry.nodeData.type !== 'RandomEvent' &&
      !!findInMapPath(slot.mapName, entry, slot, 'PassThrough'),
  );
}

function slotTagProblems(entry: WorldNodeEntry): string[] {
  const tags = happeningSlotTags(entry);
  const has = (tag: HappeningSlotTag) => tags.includes(tag);
  const onPath = tileIsOnPath(entry.mapName, entry.x, entry.y);
  return [
    ...tags
      .filter(
        (tag) => !(HAPPENING_SLOT_TAGS as readonly string[]).includes(tag),
      )
      .map((tag) => `has unknown tag "${tag}"`),
    has('OnRoad') === has('OffRoad')
      ? 'needs exactly one of OnRoad or OffRoad'
      : undefined,
    has('OnRoad') !== onPath
      ? `is tagged ${onPath ? 'OffRoad' : 'OnRoad'} but sits ${onPath ? 'on' : 'off'} the path`
      : undefined,
    has('Remote') && has('OnRoad') ? 'is Remote but OnRoad' : undefined,
  ].filter((problem) => problem !== undefined);
}

function slotIssues(): AnalysisIssue[] {
  return worldNodesOfType('RandomEvent').flatMap((entry) => {
    const where = `${entry.nodeName} (${entry.x}, ${entry.y})`;
    if (!entry.nodeData.gid) return [analysisFail(`${where} has no tile`)];
    return [
      ...slotTagProblems(entry).map((problem) =>
        analysisFail(`${where} ${problem}`),
      ),
      ...(isSlotReachable(entry)
        ? []
        : [analysisFail(`${where} can't be reached from any node on its map`)]),
    ];
  });
}

function taskIssues(): AnalysisIssue[] {
  return getEntriesByType<TaskContent>('task')
    .filter((task) => {
      const nodeName =
        'nodeName' in task.requirement ? task.requirement.nodeName : '';
      return worldNodeByName(nodeName)?.nodeData.type === 'RandomEvent';
    })
    .map((task) =>
      analysisFail(`task ${task.name} targets a RandomEvent slot`),
    );
}

// Key items only move through happenings, so only those, their encounters and merchants may name one.
function keyItemIssues(): AnalysisIssue[] {
  const keyItemIds = new Set(
    getEntriesByType<ItemContent>('item')
      .filter((item) => item.keyItem)
      .map((item) => item.id as string),
  );
  const happeningContentIds = new Set<string>(
    happeningsAll().map((happening) =>
      happening.kind === 'Fight'
        ? happening.encounterId
        : happening.exchangeNodeId,
    ),
  );
  const isAllowed = (entry: IsContentItem) =>
    entry.__type === 'item' ||
    entry.__type === 'happening' ||
    happeningContentIds.has(entry.id);

  return [...allContentById().values()]
    .filter((entry) => !isAllowed(entry))
    .flatMap((entry) =>
      uniq(
        contentRefsOf(entry as Record<string, unknown>, ['item'])
          .map((ref) => ref.name)
          .filter((id) => keyItemIds.has(id)),
      ).map((id) =>
        analysisFail(
          `${entry.__type} ${entry.name} uses key item ${getEntry<ItemContent>(id)?.name}`,
        ),
      ),
    );
}

function keyItemsTaken(): Set<string> {
  return new Set(
    happeningsAll().flatMap((happening) => [
      ...[...happening.unlockConditions, ...happening.spawnConditions]
        .filter((condition) => condition.kind === 'OwnItem')
        .map((condition) => condition.itemId),
      ...happeningSpentItems(happening),
    ]),
  );
}

// A key item nothing takes or checks for dead-ends its chain.
function unusedKeyItemIssues(): AnalysisIssue[] {
  const taken = keyItemsTaken();
  return getEntriesByType<ItemContent>('item')
    .filter((item) => !!item.keyItem && !taken.has(item.id))
    .map((item) =>
      analysisWarn(`key item ${item.name} is never taken or checked for`),
    );
}

export function runHappeningsAnalysis(): AnalysisRunResult {
  const mapNames = uniq(
    worldNodesOfType('RandomEvent').map((entry) => entry.mapName),
  );
  const checks = [
    ...happeningsAll().map(checkHappening),
    ...analysisIssueChecks(
      'happenings:world',
      'Slots',
      [
        ...mapNames.flatMap(mapIssues),
        ...slotIssues(),
        ...taskIssues(),
        ...keyItemIssues(),
        ...unusedKeyItemIssues(),
        ...choiceWorldIssues(),
      ],
      'Every slot is reachable, every slotted map has a cap, no task targets a slot, key items stay with merchants, and choice flags and fights line up.',
    ),
  ];

  return {
    checks,
    summary: `${happeningsAll().length} happenings over ${worldNodesOfType('RandomEvent').length} slots.`,
  };
}
