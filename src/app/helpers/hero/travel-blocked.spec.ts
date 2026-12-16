// @vitest-environment jsdom
import { ledgerMark } from '@felfhenor/core';
import { ensureHappening } from '@helpers/content/ensure-happening';
import {
  worldCameraRequest,
  worldNodeBlockedPulseRequest,
  worldViewedNode,
} from '@helpers/engine/ui';
import {
  travelBlockedLocate,
  travelReportBlocked,
} from '@helpers/hero/travel-blocked';
import type { HappeningId } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { captureNotifications } from '@/testing/notify';
import { locationOf, seedWorldNodes } from '@/testing/world';

const mist = ensureHappening({ id: 'mist' as HappeningId, name: 'Mist' });

function seedBlocker(
  blockerMap: string,
  isActive = true,
  isMapVisited = true,
): string {
  const { Camp: camp, Slot: slot } = seedWorldNodes([
    { name: 'Camp', type: 'Kingdom', x: 1 },
    { name: 'Slot', type: 'RandomEvent', mapName: blockerMap, x: 4 },
  ]);
  seedContent([mist]);
  seedGamestate((state) => {
    state.world.currentLocation = locationOf(camp);
    ledgerMark(state.discoveredMaps, camp.mapName);
    if (isMapVisited) ledgerMark(state.discoveredMaps, blockerMap);
    if (isActive) {
      state.happenings.active[slot.nodeName] = {
        happeningId: mist.id,
        spawnedAtTick: 0,
      };
    }
  });
  worldCameraRequest.set(undefined);
  worldNodeBlockedPulseRequest.set(undefined);
  worldViewedNode.set(undefined);
  return slot.nodeName;
}

describe('travelReportBlocked', () => {
  it('warns and pulses the blocker', () => {
    const blocker = seedBlocker('TestMap');
    const notifications = captureNotifications();

    travelReportBlocked('Camp', blocker);

    expect(notifications).toEqual([
      { message: expect.stringContaining('Mist'), type: 'warning' },
    ]);
    expect(worldNodeBlockedPulseRequest()).toEqual({ nodeName: blocker });
  });
});

describe('travelBlockedLocate', () => {
  it('pans to a blocker on the party map', () => {
    const blocker = seedBlocker('TestMap');

    travelBlockedLocate(blocker);

    expect(worldCameraRequest()?.target).toMatchObject({ x: 4 });
    expect(worldNodeBlockedPulseRequest()).toEqual({ nodeName: blocker });
  });

  it('pans to an encounter node blocker', () => {
    seedBlocker('TestMap');
    const { Gate: gate } = seedWorldNodes([
      { name: 'Gate', type: 'ExploreNode', x: 6 },
    ]);

    travelBlockedLocate(gate.nodeName);

    expect(worldNodeBlockedPulseRequest()).toEqual({ nodeName: 'Gate' });
  });

  it('views the map of a blocker on another map', () => {
    const blocker = seedBlocker('OtherMap');

    travelBlockedLocate(blocker);

    expect(worldViewedNode()?.nodeName).toBe(blocker);
    expect(worldCameraRequest()).toBeUndefined();
  });

  it('stays put for a blocker on a map the party has not visited', () => {
    travelBlockedLocate(seedBlocker('OtherMap', true, false));

    expect(worldViewedNode()).toBeUndefined();
    expect(worldCameraRequest()).toBeUndefined();
  });

  it('stays put once the blocker is cleared', () => {
    travelBlockedLocate(seedBlocker('TestMap', false));

    expect(worldCameraRequest()).toBeUndefined();
    expect(worldNodeBlockedPulseRequest()).toBeUndefined();
  });
});
