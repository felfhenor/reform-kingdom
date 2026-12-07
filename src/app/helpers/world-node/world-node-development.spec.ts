import {
  pruneInvalidWorldNodeDevelopmentLevels,
  worldNodeDevelopmentLevelUpCost,
} from '@helpers/world-node/world-node-development';
import type { ItemId, WorldNodeDevelopable } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { seedGamestate } from '@/testing/gamestate';

function buildDevelopable(required: number[] = [500, 10000, 25000]) {
  return {
    levels: required.map((amount, index) => ({
      costs: [{ itemId: 'Gold Coin' as ItemId, required: amount }],
      developTime: (index + 1) * 300,
    })),
  } satisfies WorldNodeDevelopable;
}

describe('worldNodeDevelopmentLevelUpCost', () => {
  it('scales the costs by the development material boost', () => {
    seedGamestate((state) => {
      state.globalEffectSums.developMaterialBoost = -0.5;
    });

    expect(worldNodeDevelopmentLevelUpCost(buildDevelopable(), 0)).toEqual([
      { itemId: 'Gold Coin', required: 250 },
    ]);
    expect(worldNodeDevelopmentLevelUpCost(buildDevelopable(), 99)).toEqual([]);
  });
});

describe('pruneInvalidWorldNodeDevelopmentLevels', () => {
  it('keeps a pending development that still has a level to reach', () => {
    const result = pruneInvalidWorldNodeDevelopmentLevels(
      { Shrine: { level: 1, developCompletesAtTick: 50 } },
      () => buildDevelopable(),
    );

    expect(result).toEqual({
      Shrine: { level: 1, developCompletesAtTick: 50 },
    });
  });

  it('drops a pending development once the clamped level is already max', () => {
    const result = pruneInvalidWorldNodeDevelopmentLevels(
      { Shrine: { level: 5, developCompletesAtTick: 50 } },
      () => buildDevelopable([500]),
    );

    expect(result).toEqual({ Shrine: { level: 1 } });
  });

  it('drops entries whose node no longer resolves to developable content', () => {
    const result = pruneInvalidWorldNodeDevelopmentLevels(
      { "Founder's Shrine": { level: 1 }, Removed: { level: 1 } },
      (nodeName) =>
        nodeName === "Founder's Shrine" ? buildDevelopable() : undefined,
    );

    expect(result).toEqual({ "Founder's Shrine": { level: 1 } });
  });

  // Older saves stored -1 for nodes that had no levels yet.
  it('raises a negative stored level to 0', () => {
    const result = pruneInvalidWorldNodeDevelopmentLevels(
      { 'Oasis Wellspring': { level: -1 } },
      () => buildDevelopable(),
    );

    expect(result).toEqual({ 'Oasis Wellspring': { level: 0 } });
  });
});
