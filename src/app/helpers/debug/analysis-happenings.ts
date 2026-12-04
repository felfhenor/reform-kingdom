import { getEntriesByType, getEntry } from '@helpers/content/content';
import {
  analysisFail,
  analysisIssueChecks,
} from '@helpers/debug/analysis-utils';
import {
  happeningsAll,
  isHappeningTriggered,
} from '@helpers/happening/happening-content';
import { regionForMap, regionSealedBy } from '@helpers/lore/region-intro';
import { allMaps } from '@helpers/maps';
import { findInMapPath } from '@helpers/pathfinding/pathfinding';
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
  HappeningCondition,
  HappeningContent,
  RegionContent,
  TaskContent,
  WorldNodeEntry,
} from '@interfaces';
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
    case 'ResolveHappening':
      return getEntry<HappeningContent>(condition.happeningId)
        ? undefined
        : `happening "${condition.happeningId}" does not exist`;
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

  return [
    happening.maps.length === 0 ? 'it has no maps' : undefined,
    ...mapProblems,
    ...slotProblems,
  ].filter((problem) => problem !== undefined);
}

function happeningProblems(happening: HappeningContent): string[] {
  const triggeredReturns =
    isHappeningTriggered(happening) &&
    happening.lifetime > 0 &&
    happening.onExpire === 'ReturnToPool';

  return [
    ...encounterProblems(happening),
    ...placementProblems(happening),
    ...[...happening.unlockConditions, ...happening.spawnConditions].map(
      conditionProblem,
    ),
    happening.sprite === '' ? 'it has no sprite' : undefined,
    triggeredReturns
      ? 'a triggered happening that returns to the pool respawns at once'
      : undefined,
    happening.firstVisit && isHappeningTriggered(happening)
      ? 'a first-visit happening ignores its spawn conditions'
      : undefined,
    happening.firstVisit && happening.onExpire === 'ReturnToPool'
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

function slotIssues(): AnalysisIssue[] {
  return worldNodesOfType('RandomEvent').flatMap((entry) => {
    const where = `${entry.nodeName} (${entry.x}, ${entry.y})`;
    if (!entry.nodeData.gid) return [analysisFail(`${where} has no tile`)];
    return isSlotReachable(entry)
      ? []
      : [analysisFail(`${where} can't be reached from any node on its map`)];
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

export function runHappeningsAnalysis(): AnalysisRunResult {
  const mapNames = uniq(
    worldNodesOfType('RandomEvent').map((entry) => entry.mapName),
  );
  const checks = [
    ...happeningsAll().map(checkHappening),
    ...analysisIssueChecks(
      'happenings:world',
      'Slots',
      [...mapNames.flatMap(mapIssues), ...slotIssues(), ...taskIssues()],
      'Every slot is reachable, every slotted map has a cap, and no task targets a slot.',
    ),
  ];

  return {
    checks,
    summary: `${happeningsAll().length} happenings over ${worldNodesOfType('RandomEvent').length} slots.`,
  };
}
