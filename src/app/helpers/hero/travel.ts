import { caravanMarkVisited } from '@helpers/caravan/caravan';
import { categoryMessageLog } from '@helpers/combat/combat-log';
import {
  DEATHS_DOOR_MINIMUM_SECONDS,
  DEATHS_DOOR_SECONDS_PER_MAP,
  TRAVEL_UNITS_PER_TICK,
} from '@helpers/config';
import {
  autoModeIsEnabled,
  autoModeToggle,
} from '@helpers/decree/auto-mode-state';
import { encounterStartFight } from '@helpers/encounter/encounter';
import { encounterTryIntimidate } from '@helpers/encounter/encounter-auto-win';
import { encounterRandomStartFight } from '@helpers/encounter/encounter-random-combat';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import {
  happeningChoiceOpenOnArrival,
  happeningForcedChoiceBlocksTravel,
  mapNodeAutoShowOnArrival,
} from '@helpers/engine/ui';
import { happeningAtSlot } from '@helpers/happening/happening-slot';
import {
  addGlobalEffect,
  isGlobalEffectActive,
} from '@helpers/hero/global-effects';
import { regionBuffsSync } from '@helpers/hero/region-buffs';
import {
  travelStepUnitsCost,
  travelTicksRemaining,
  travelTicksToUnits,
  travelUnitsToTicks,
} from '@helpers/hero/travel-progress';
import { t } from '@helpers/i18n/i18n';
import { nodeNameText } from '@helpers/i18n/i18n-content';
import { gatheringStart, gatheringStop } from '@helpers/item/gathering';
import { regionNameForMap } from '@helpers/lore/region-intro';
import { mapHopsBetween } from '@helpers/pathfinding/pathfinding';
import { travelRouteTo } from '@helpers/pathfinding/pathfinding-travel';
import {
  globalEffectSumsState,
  updateGamestate,
  worldCombatState,
  worldCurrentLocationState,
  worldTravelState,
} from '@helpers/state-game';
import { homeNodeGet } from '@helpers/town/town-spawn';
import { currentLocationSet } from '@helpers/world';
import { worldNodeExploreRandomIsAvailable } from '@helpers/world-node/world-node-encounter';
import { isWorldNodeGateOpen } from '@helpers/world-node/world-node-gate';
import { deathPenaltyMultiplier } from '@helpers/world-node/world-node-outpost';
import { worldNodeVisit } from '@helpers/world-node/world-node-visit';
import {
  isWorldNodeCollectibleGateMet,
  worldNodeByName,
  worldNodeCaravan,
  worldNodeEncounter,
  worldNodeEncounterRandom,
  worldNodeGathering,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type {
  CurrentLocation,
  GlobalEffectId,
  HappeningToll,
  TravelStep,
} from '@interfaces';

export {
  travelPathTotalTicks,
  travelStepTicksCost,
} from '@helpers/hero/travel-cost';

// Remaining seconds until arrival if actively traveling toward this node,
// else undefined - drives a disabled "mm:ss" travel button in the UI.
export function travelEtaSecondsTo(nodeName: string): number | undefined {
  const travel = worldTravelState();
  if (
    travel.status !== 'Traveling' ||
    travel.destinationNodeName !== nodeName
  ) {
    return undefined;
  }

  return travelTicksRemaining(
    travel.path,
    worldCurrentLocationState(),
    travel.ticksIntoStep,
  );
}

// Deaths Door/Healing/active combat are the only true blockers - being mid-Travel is not,
// so the party can redirect to a new destination without arriving first.
export function canPartyTravel(): boolean {
  return (
    !isGlobalEffectActive('Deaths Door' as GlobalEffectId) &&
    !isGlobalEffectActive('Healing' as GlobalEffectId) &&
    !worldCombatState()
  );
}

// Settles the party as arrived without moving - used when a redirect targets the tile they're already on.
function travelArriveWithoutMoving(destinationNodeName: string): void {
  const location = worldCurrentLocationState();

  updateGamestate((state) => {
    state.world.travel = { status: 'Idle', path: [], ticksIntoStep: 0 };
    return state;
  });

  travelArriveAtNode(destinationNodeName, { kind: 'Move', ...location });
}

// Safety net for an unroutable tile (e.g. walled off by a map edit): recall to kingdom and log where it happened.
function travelRecoverFromPathingFailure(destinationNodeName: string): void {
  const location = worldCurrentLocationState();
  const kingdom = worldNodesOfType('Kingdom')[0];

  if (kingdom) {
    travelRelocateTo(kingdom);
  } else {
    updateGamestate((state) => {
      state.world.travel = { status: 'Idle', path: [], ticksIntoStep: 0 };
      return state;
    });
  }

  categoryMessageLog(
    'Travel',
    location.mapName,
    t('travel.pathingErrorRecalled', {
      destinationNodeName: nodeNameText(destinationNodeName),
      mapName: regionNameForMap(location.mapName),
      x: location.x,
      y: location.y,
    }),
  );
}

// Instant jump that skips pathing and arrival side effects (encounters, gathering).
export function travelRelocateTo(destination: CurrentLocation): void {
  const previousMapName = worldCurrentLocationState().mapName;

  gatheringStop();

  currentLocationSet({
    mapName: destination.mapName,
    x: destination.x,
    y: destination.y,
  });

  regionBuffsSync(previousMapName, destination.mapName);

  updateGamestate((state) => {
    state.world.travel = { status: 'Idle', path: [], ticksIntoStep: 0 };
    return state;
  });
}

// Walking onto a happening records the tile before it, the only way back until it's resolved.
function travelTollTo(
  target: string,
  path: TravelStep[],
): HappeningToll | undefined {
  if (!happeningAtSlot(target)) return undefined;
  const before =
    path.length > 1 ? path[path.length - 2] : worldCurrentLocationState();
  return {
    slotName: target,
    from: { mapName: before.mapName, x: before.x, y: before.y },
  };
}

function travelLogBlocked(
  destinationNodeName: string,
  blockedBy: string,
): void {
  categoryMessageLog(
    'Travel',
    worldCurrentLocationState().mapName,
    t('travel.thePathIsBlocked', {
      destinationNodeName: nodeNameText(destinationNodeName),
      blockedBy: nodeNameText(blockedBy),
    }),
  );
}

// Manual travel fully disables Auto Mode (not just pauses it) - the player has taken the wheel back.
export function travelStart(
  destinationNodeName: string,
  isAutoMode = false,
): boolean {
  if (!isAutoMode && autoModeIsEnabled()) autoModeToggle(false);
  if (!canPartyTravel()) return false;
  // Auto Mode ignores happenings, so it never stalls on one.
  if (!isAutoMode && happeningForcedChoiceBlocksTravel()) return false;

  const destinationEntry = worldNodeByName(destinationNodeName);
  if (
    destinationEntry &&
    (!isWorldNodeCollectibleGateMet(destinationEntry) ||
      !isWorldNodeGateOpen(destinationEntry))
  ) {
    return false;
  }

  const travel = worldTravelState();
  const wasTraveling = travel.status === 'Traveling';
  if (wasTraveling && travel.destinationNodeName === destinationNodeName) {
    return false;
  }

  const route = travelRouteTo(destinationNodeName, !isAutoMode);
  if (!route) {
    travelRecoverFromPathingFailure(destinationNodeName);
    return false;
  }
  const { path } = route;
  if (route.blockedBy) travelLogBlocked(destinationNodeName, route.blockedBy);
  if (route.blockedBy && route.path.length === 0) return false;
  const target = route.nodeName;
  // Manual click on the current tile is a no-op (avoids stray re-triggers); Auto Mode falls
  // through instead, since it deliberately re-targets the node the party is already on.
  if (path.length === 0 && !wasTraveling && !isAutoMode) return false;

  analyticsSendDesignEvent(
    `World:Travel:Start:${analyticsSafeSegment(destinationNodeName)}`,
  );
  gatheringStop();

  if (path.length === 0) {
    travelArriveWithoutMoving(target);
    return true;
  }

  const toll = travelTollTo(target, path);
  updateGamestate((state) => {
    state.world.travel = {
      status: 'Traveling',
      destinationNodeName: target,
      path,
      ticksIntoStep: 0,
    };
    state.happenings.toll = toll;
    return state;
  });

  categoryMessageLog(
    'Travel',
    worldCurrentLocationState().mapName,
    wasTraveling
      ? t('travel.thePartyChangedCourse', {
          destinationNodeName: nodeNameText(target),
        })
      : t('travel.thePartyLeftFor', {
          destinationNodeName: nodeNameText(target),
        }),
  );

  return true;
}

// Per-hop time models the trip home, so reviving in place skips it; the minimum keeps a nearby death costing a beat.
function deathsDoorDurationTicks(): number {
  const home = homeNodeGet();
  const hops =
    home && !globalEffectSumsState().reviveInPlace
      ? mapHopsBetween(worldCurrentLocationState().mapName, home.mapName)
      : 0;
  const baseTicks = Math.max(
    DEATHS_DOOR_MINIMUM_SECONDS,
    hops * DEATHS_DOOR_SECONDS_PER_MAP,
  );
  return Math.ceil(baseTicks * deathPenaltyMultiplier(home?.nodeName));
}

export function travelBeginDeathsDoor(): void {
  addGlobalEffect('Deaths Door' as GlobalEffectId, deathsDoorDurationTicks());

  categoryMessageLog(
    'Travel',
    worldCurrentLocationState().mapName,
    globalEffectSumsState().reviveInPlace
      ? t('travel.awaitsRevival')
      : t('travel.awaitsRecall'),
  );
}

function travelArriveAtNode(
  destinationNodeName: string | undefined,
  tile: TravelStep,
): void {
  if (!destinationNodeName) return;

  categoryMessageLog(
    'Travel',
    tile.mapName,
    t('travel.thePartyHasArrived', {
      destinationNodeName: nodeNameText(destinationNodeName),
    }),
  );

  const node = worldNodeByName(destinationNodeName);
  if (!node) return;

  worldNodeVisit(node);
  mapNodeAutoShowOnArrival(node);
  happeningChoiceOpenOnArrival(node);

  const caravan = worldNodeCaravan(node);
  if (caravan) caravanMarkVisited(caravan.id);

  const encounter = worldNodeEncounter(node);
  if (encounter) {
    if (encounterTryIntimidate(encounter, destinationNodeName)) return;

    encounterStartFight(encounter.id, 0, destinationNodeName);
    return;
  }

  const encounterRandom = worldNodeEncounterRandom(node);
  if (encounterRandom) {
    if (worldNodeExploreRandomIsAvailable(node)) {
      encounterRandomStartFight(node, 0);
    }
    return;
  }

  const gathering = worldNodeGathering(node);
  if (gathering) gatheringStart(destinationNodeName);
}

// Chains into every following step the carried progress covers (incl. instant Teleports) within the same tick.
function travelCompleteStep(
  destinationNodeName: string | undefined,
  completedStep: TravelStep,
  remainingPath: TravelStep[],
  carriedUnits: number,
): void {
  const previousLocation = worldCurrentLocationState();
  currentLocationSet({
    mapName: completedStep.mapName,
    x: completedStep.x,
    y: completedStep.y,
  });
  regionBuffsSync(previousLocation.mapName, completedStep.mapName);

  if (remainingPath.length === 0) {
    updateGamestate((state) => {
      state.world.travel = { status: 'Idle', path: [], ticksIntoStep: 0 };
      return state;
    });

    travelArriveAtNode(destinationNodeName, completedStep);
    return;
  }

  const [nextStep, ...restOfPath] = remainingPath;
  const nextCost = travelStepUnitsCost(nextStep, completedStep);
  if (carriedUnits >= nextCost) {
    travelCompleteStep(
      destinationNodeName,
      nextStep,
      restOfPath,
      carriedUnits - nextCost,
    );
    return;
  }

  updateGamestate((state) => {
    state.world.travel.path = remainingPath;
    state.world.travel.ticksIntoStep = travelUnitsToTicks(carriedUnits);
    return state;
  });
}

export function travelProcessTick(): void {
  const travel = worldTravelState();
  if (travel.status === 'Idle' || travel.path.length === 0) return;

  const [currentStep, ...restOfPath] = travel.path;
  const stepCost = travelStepUnitsCost(
    currentStep,
    worldCurrentLocationState(),
  );
  const progress =
    travelTicksToUnits(travel.ticksIntoStep) + TRAVEL_UNITS_PER_TICK;

  if (progress < stepCost) {
    updateGamestate((state) => {
      state.world.travel.ticksIntoStep = travelUnitsToTicks(progress);
      return state;
    });
    return;
  }

  travelCompleteStep(
    travel.destinationNodeName,
    currentStep,
    restOfPath,
    progress - stepCost,
  );
}
