import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/pathfinding/pathfinding-travel');

import { decreeRouteTo } from '@helpers/decree/decree-route';
import {
  travelPathThroughNodesTo,
  travelRouteTo,
} from '@helpers/pathfinding/pathfinding-travel';
import type { TravelStep, WorldNodeEntry } from '@interfaces';

import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const MAP = 'TestMap';

function move(x: number): TravelStep {
  return { kind: 'Move', mapName: MAP, x, y: 0 };
}

let gateway: WorldNodeEntry;
let target: WorldNodeEntry;

beforeEach(() => {
  vi.resetAllMocks();
  ({ Gate: gateway, Target: target } = seedWorldNodes([
    { name: 'Gate', type: 'ExploreNode', x: 2 },
    { name: 'Target', type: 'ExploreNode', x: 3 },
  ]));
  seedGamestate();
});

describe('decreeRouteTo', () => {
  it('goes straight to a reachable target', () => {
    vi.mocked(travelRouteTo).mockReturnValue({
      nodeName: target.nodeName,
      path: [move(1), move(2), move(3)],
    });

    expect(decreeRouteTo(target, () => false)).toEqual({
      hop: target,
      steps: 3,
    });
  });

  it('hops to the node blocking the target, counting steps to the target, if the caller can stop there', () => {
    vi.mocked(travelRouteTo).mockReturnValue({
      nodeName: gateway.nodeName,
      path: [move(1), move(2)],
      blockedBy: gateway.nodeName,
    });
    vi.mocked(travelPathThroughNodesTo).mockReturnValue([
      move(1),
      move(2),
      move(3),
    ]);
    const canStopAt = vi.fn(() => true);

    expect(decreeRouteTo(target, canStopAt)).toEqual({
      hop: gateway,
      steps: 3,
    });
    expect(canStopAt).toHaveBeenCalledWith(gateway);

    expect(decreeRouteTo(target, () => false)).toBeUndefined();
  });

  it('gives up with no route', () => {
    expect(decreeRouteTo(target, () => true)).toBeUndefined();
  });
});
