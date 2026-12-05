import { ensureHappening } from '@helpers/content/ensure-happening';
import { happeningConditionMet } from '@helpers/happening/happening-condition';
import { pruneInvalidHappenings } from '@helpers/happening/happening-migrate';
import {
  happeningSlotPickOnMap,
  happeningSpreadSlotPick,
} from '@helpers/happening/happening-pick';
import { happeningSlotTags } from '@helpers/happening/happening-slot';
import { happeningResolveAtSlot } from '@helpers/happening/happening-spawn';
import { gamestate, happeningsState } from '@helpers/state-game';
import type { HappeningId, RegionId, WorldNodeEntry } from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const wolves = ensureHappening({ id: 'wolves' as HappeningId, name: 'Wolves' });
let slots: Record<string, WorldNodeEntry>;

beforeEach(() => {
  seedContent([wolves]);
  slots = seedWorldNodes([
    { name: 'Near', type: 'RandomEvent', x: 1 },
    { name: 'Taken', type: 'RandomEvent', x: 0 },
  ]);
  seedGamestate((state) => {
    state.happenings.active[slots['Taken'].nodeName] = {
      happeningId: wolves.id,
      spawnedAtTick: 0,
    };
  });
});

describe('happeningResolveAtSlot', () => {
  it('frees the slot and ends the happening for the run', () => {
    inTick(() => happeningResolveAtSlot(slots['Taken'].nodeName));

    expect(happeningsState().active).toEqual({});
    expect(happeningsState().removed[wolves.id]).toBeDefined();
    expect(
      happeningConditionMet(gamestate(), {
        kind: 'ResolveHappening',
        happeningId: wolves.id,
      }),
    ).toBe(true);
  });
});

describe('happeningConditionMet', () => {
  it('reads seals and cleared nodes', () => {
    const state = seedGamestate((s) => {
      s.runStats.seals['carrina' as RegionId] = 5;
      s.clearedWorldNodes = { Den: { foundAt: 1 } };
    });

    expect(
      happeningConditionMet(state, {
        kind: 'SealRegion',
        regionId: 'carrina' as RegionId,
      }),
    ).toBe(true);
    expect(
      happeningConditionMet(state, { kind: 'ClearNode', nodeName: 'Den' }),
    ).toBe(true);
    expect(
      happeningConditionMet(state, { kind: 'ClearNode', nodeName: 'Lair' }),
    ).toBe(false);
  });
});

describe('happeningSpreadSlotPick', () => {
  it('picks from the free slots only', () => {
    expect(happeningSpreadSlotPick([slots['Near']], [slots['Taken']])).toBe(
      slots['Near'],
    );
    expect(happeningSpreadSlotPick([], [])).toBeUndefined();
  });
});

describe('preferredTag', () => {
  const toll = ensureHappening({
    id: 'toll' as HappeningId,
    name: 'Toll',
    preferredTag: 'Blocker',
    spawnConditions: [{ kind: 'HappeningFlag', flag: 'toll' }],
  });
  const tags = (value: string) => [{ name: 'tags', type: 'string', value }];

  beforeEach(() => {
    seedContent([toll]);
    slots = seedWorldNodes([
      { name: 'Field', type: 'RandomEvent', x: 0, properties: tags('OffRoad') },
      {
        name: 'Bridge',
        type: 'RandomEvent',
        x: 1,
        properties: tags(' OnRoad , Blocker '),
      },
    ]);
  });

  it('reads trimmed comma-separated slot tags', () => {
    expect(happeningSlotTags(slots['Bridge'])).toEqual(['OnRoad', 'Blocker']);
  });

  it('picks a free slot with the tag', () => {
    const state = seedGamestate();
    expect(
      happeningSlotPickOnMap(state, toll, 'TestMap', new Set())?.nodeName,
    ).toBe(slots['Bridge'].nodeName);
  });

  it('falls back to any free slot when none with the tag is free', () => {
    const state = seedGamestate();
    const blocked = new Set([slots['Bridge'].nodeName]);
    expect(
      happeningSlotPickOnMap(state, toll, 'TestMap', blocked)?.nodeName,
    ).toBe(slots['Field'].nodeName);
  });
});

describe('pruneInvalidHappenings', () => {
  it('drops entries for missing slots and content', () => {
    const pruned = pruneInvalidHappenings({
      ...gamestate().happenings,
      active: {
        [slots['Taken'].nodeName]: { happeningId: wolves.id, spawnedAtTick: 0 },
        Gone: { happeningId: wolves.id, spawnedAtTick: 0 },
        [slots['Near'].nodeName]: {
          happeningId: 'cut' as HappeningId,
          spawnedAtTick: 0,
        },
      },
      removed: { ['cut' as HappeningId]: { foundAt: 1 } },
    });

    expect(Object.keys(pruned.active)).toEqual([slots['Taken'].nodeName]);
    expect(pruned.removed).toEqual({});
  });
});
