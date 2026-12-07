// @vitest-environment jsdom
import { ensureHappening } from '@helpers/content/ensure-happening';
import {
  worldCameraRequest,
  worldNodeBlockedPulseRequest,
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

function seedBlocker(blockerMap: string, isActive = true): string {
  const { Camp: camp, Slot: slot } = seedWorldNodes([
    { name: 'Camp', type: 'Kingdom', x: 1 },
    { name: 'Slot', type: 'RandomEvent', mapName: blockerMap, x: 4 },
  ]);
  seedContent([mist]);
  seedGamestate((state) => {
    state.world.currentLocation = locationOf(camp);
    if (isActive) {
      state.happenings.active[slot.nodeName] = {
        happeningId: mist.id,
        spawnedAtTick: 0,
      };
    }
  });
  worldCameraRequest.set(undefined);
  worldNodeBlockedPulseRequest.set(undefined);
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

  it.each([
    ['stays put for a blocker on another map', 'OtherMap', true],
    ['stays put once the blocker is cleared', 'TestMap', false],
  ])('%s', (_, blockerMap, isActive) => {
    travelBlockedLocate(seedBlocker(blockerMap, isActive));

    expect(worldCameraRequest()).toBeUndefined();
    expect(worldNodeBlockedPulseRequest()).toBeUndefined();
  });
});
