import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureHappening } from '@helpers/content/ensure-happening';
import { ensureRegion } from '@helpers/content/ensure-region';
import {
  happeningForcedAtSlot,
  happeningResolveInState,
} from '@helpers/happening/happening-slot';
import { nodeNameText } from '@helpers/i18n/i18n-content';
import { findInMapPath } from '@helpers/pathfinding/pathfinding';
import { worldNodeInteractionKind } from '@helpers/world-node/world-node-status';
import {
  isWorldNodeCollectibleGateMet,
  worldNodeEncounter,
} from '@helpers/world-node/world-nodes';
import type {
  EncounterId,
  HappeningContent,
  HappeningId,
  PathNodeRule,
  RegionId,
  WorldNodeEntry,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const encounter = ensureEncounter({ id: 'wolf' as EncounterId, name: 'Wolf' });
const wolves = ensureHappening({
  id: 'wolves' as HappeningId,
  name: 'Wolf Pack',
  encounterId: encounter.id,
});

const vale = ensureRegion({
  id: 'vale' as RegionId,
  name: 'Test Vale',
  mapName: 'TestMap',
});

let slot: WorldNodeEntry;

function occupy(): void {
  seedGamestate((state) => {
    state.happenings.active[slot.nodeName] = {
      happeningId: wolves.id,
      spawnedAtTick: 0,
    };
  });
}

beforeEach(() => {
  seedContent([encounter, wolves, vale]);
  slot = seedWorldNodes([{ name: 'Random Event', type: 'RandomEvent', x: 2 }])[
    'Random Event'
  ];
  seedGamestate();
});

describe('RandomEvent slots', () => {
  it('get a unique name from their map and object id', () => {
    expect(slot.nodeName).toBe('RandomEvent:TestMap:1');
  });

  it('are hidden and resolve to nothing while empty', () => {
    expect(isWorldNodeCollectibleGateMet(slot)).toBe(false);
    expect(worldNodeEncounter(slot)).toBeUndefined();
    expect(worldNodeInteractionKind(slot)).toBeUndefined();
    expect(nodeNameText(slot.nodeName)).toBe('Test Vale');
  });

  it("act as their happening's encounter while occupied", () => {
    occupy();
    expect(isWorldNodeCollectibleGateMet(slot)).toBe(true);
    expect(worldNodeEncounter(slot)?.id).toBe(encounter.id);
    expect(worldNodeInteractionKind(slot)).toBe('Explore');
    expect(nodeNameText(slot.nodeName)).toBe('Wolf Pack');
  });

  it("only block the party's path, and only while occupied", () => {
    const across = (rule: PathNodeRule) =>
      findInMapPath('TestMap', { x: 1, y: 0 }, { x: 3, y: 0 }, rule);
    expect(across('Avoid')?.length).toBe(2);

    occupy();
    expect(across('Avoid')?.length).toBeGreaterThan(2);
    expect(across('AvoidExceptHappenings')?.length).toBe(2);
  });
});

describe('happeningResolveInState', () => {
  function resolve(onResolve: HappeningContent['onResolve']) {
    seedContent([encounter, ensureHappening({ ...wolves, onResolve }), vale]);
    return seedGamestate((state) => {
      state.happenings.active[slot.nodeName] = {
        happeningId: wolves.id,
        spawnedAtTick: 0,
      };
      happeningResolveInState(state, slot.nodeName);
    }).happenings;
  }

  it('frees the slot and removes the happening for the run', () => {
    const happenings = resolve('Remove');
    expect(happenings.active).toEqual({});
    expect(happenings.resolved[wolves.id]).toBeDefined();
    expect(happenings.removed[wolves.id]).toBeDefined();
  });

  it('keeps a ReturnToPool happening in the pool, still marked resolved', () => {
    const happenings = resolve('ReturnToPool');
    expect(happenings.active).toEqual({});
    expect(happenings.resolved[wolves.id]).toBeDefined();
    expect(happenings.removed[wolves.id]).toBeUndefined();
  });

  it('clears its clearFlags so the chain that spawned it can run again', () => {
    seedContent([
      encounter,
      ensureHappening({ ...wolves, clearFlags: ['helped'] }),
      vale,
    ]);
    const { happenings } = seedGamestate((state) => {
      state.happenings.flags['helped'] = { foundAt: 1 };
      state.happenings.flagSlots['helped'] = slot.nodeName;
      state.happenings.active[slot.nodeName] = {
        happeningId: wolves.id,
        spawnedAtTick: 0,
      };
      happeningResolveInState(state, slot.nodeName);
    });
    expect(happenings.flags['helped']).toBeUndefined();
    expect(happenings.flagSlots['helped']).toBeUndefined();
  });
});

describe('happeningForcedAtSlot', () => {
  function occupyWith(overrides: Partial<HappeningContent>): void {
    const happening = ensureHappening({ ...wolves, ...overrides });
    seedContent([encounter, happening, vale]);
    occupy();
  }

  it('is a choice fight, which has no maps', () => {
    occupyWith({ maps: [] });
    expect(happeningForcedAtSlot(slot.nodeName)?.id).toBe(wolves.id);
  });

  it('is any choice', () => {
    occupyWith({
      maps: ['TestMap'],
      kind: 'Choice',
      encounterId: '' as EncounterId,
    });
    expect(happeningForcedAtSlot(slot.nodeName)?.id).toBe(wolves.id);
  });

  it('is never a normally placed fight or an empty slot', () => {
    expect(happeningForcedAtSlot(slot.nodeName)).toBeUndefined();
    occupyWith({ maps: ['TestMap'] });
    expect(happeningForcedAtSlot(slot.nodeName)).toBeUndefined();
  });
});
