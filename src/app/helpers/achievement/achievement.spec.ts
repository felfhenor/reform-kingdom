import {
  achievementEarnerRun,
  achievementProgress,
  achievementProgressIsMet,
} from '@helpers/achievement/achievement';
import { ensureEdict } from '@helpers/content/ensure-edict';
import { ensureEquipment } from '@helpers/content/ensure-item';
import { ensureJob } from '@helpers/content/ensure-job';
import { ensureRegion } from '@helpers/content/ensure-region';
import type {
  CollectibleId,
  DropRarity,
  EdictId,
  EquipmentContent,
  EquipmentId,
  EquipmentItemType,
  GameId,
  JobId,
  MonsterId,
  RegionId,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import { buildCharacter, buildRunRecord } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

describe('achievementProgress', () => {
  it('caps a counter at its target', () => {
    seedGamestate((state) => {
      state.world.party = [buildCharacter({ level: 40 })];
    });

    expect(
      achievementProgress({ type: 'Reach', counter: 'PartyLevel', target: 10 }),
    ).toEqual({ current: 10, max: 10 });
  });

  it.each([['RegionsSealed' as const], ['RegionsVisited' as const]])(
    '%s leaves post-Fel regions out',
    (counter) => {
      const mire = ensureRegion({
        id: 'mire' as RegionId,
        name: 'Mire',
        mapName: 'Mire',
      });
      const bright = ensureRegion({
        id: 'bright' as RegionId,
        name: 'Brightlands',
        mapName: 'Brightlands',
        postFel: true,
      });
      seedContent([mire, bright]);
      seedGamestate((state) => {
        [mire, bright].forEach((region) => {
          state.runStats.seals[region.id] = 1;
          state.discoveredMaps[region.mapName] = { foundAt: 1 };
        });
      });

      expect(achievementProgress({ type: 'Reach', counter })).toEqual({
        current: 1,
        max: 1,
      });
    },
  );

  it("counts one hero's jobs at level 50, current job included", () => {
    seedContent([
      ensureJob({ id: 'a' as JobId, name: 'A' }),
      ensureJob({ id: 'b' as JobId, name: 'B' }),
      ensureJob({ id: 'c' as JobId, name: 'C' }),
    ]);
    const progress = (level: number) => ({
      level,
      xp: { current: 0, maximum: 1 },
    });
    seedGamestate((state) => {
      state.world.party = [
        buildCharacter({
          jobId: 'a' as JobId,
          level: 50,
          jobProgress: {
            ['b' as JobId]: progress(50),
            ['c' as JobId]: progress(49),
          },
        }),
        buildCharacter({ jobId: 'c' as JobId, level: 50 }),
      ];
    });

    expect(
      achievementProgress({ type: 'Reach', counter: 'JobsMastered' }),
    ).toEqual({ current: 2, max: 3 });
  });

  it('counts each listed monster once it has been killed', () => {
    seedGamestate((state) => {
      state.bestiary['a' as MonsterId] = {
        foundAt: 0,
        kills: 2,
        minLevelFound: 1,
        maxLevelFound: 1,
        foundAtNodes: [],
        analyzed: false,
      };
    });

    expect(
      achievementProgress({
        type: 'Defeat',
        monsterIds: ['a' as MonsterId, 'b' as MonsterId],
      }),
    ).toEqual({ current: 1, max: 2 });
  });

  it('counts each listed collectible once it has been found', () => {
    seedGamestate((state) => {
      state.collectibles['a' as CollectibleId] = { quantity: 1, foundAt: 1 };
    });

    expect(
      achievementProgress({
        type: 'Collect',
        collectibleIds: ['a' as CollectibleId, 'b' as CollectibleId],
      }),
    ).toEqual({ current: 1, max: 2 });
  });

  it('counts found legendary gear of any type, not lesser rarities', () => {
    const gear = (
      id: string,
      rarity: DropRarity,
      type: EquipmentItemType,
    ): EquipmentContent =>
      ensureEquipment({ id: id as EquipmentId, name: id, rarity, type });
    seedContent([
      gear('sword', 'Legendary', 'Sword'),
      gear('shield', 'Legendary', 'Shield'),
      gear('bow', 'Legendary', 'Bow'),
      gear('armor', 'Legendary', 'Metal Armor'),
      gear('mystic', 'Mystical', 'Sword'),
    ]);
    seedGamestate((state) => {
      ['sword', 'shield', 'armor', 'mystic'].forEach((id) => {
        state.discoveredEquipment[id as EquipmentId] = { foundAt: 1 };
      });
    });

    expect(
      achievementProgress({ type: 'Reach', counter: 'LegendaryFound' }),
    ).toEqual({ current: 3, max: 4 });
  });

  it('never treats an empty counter as met', () => {
    expect(achievementProgressIsMet({ current: 0, max: 0 })).toBe(false);
    expect(
      achievementProgress({ type: 'Reach', counter: 'OutpostsBuilt' }),
    ).toEqual({ current: 0, max: 0 });
  });
});

describe('achievementEarnerRun', () => {
  it('dates an edict clear to the run that cleared the last one', () => {
    const a = ensureEdict({ id: 'a' as EdictId, name: 'A', kind: 'Challenge' });
    const b = ensureEdict({ id: 'b' as EdictId, name: 'B', kind: 'Challenge' });
    seedContent([a, b]);
    const condition = { type: 'ClearEdicts', kind: 'Challenge' } as const;
    const runs = [
      buildRunRecord({ id: 'late' as GameId, endedAt: 30, edicts: [a.id] }),
      buildRunRecord({ id: 'b' as GameId, endedAt: 20, edicts: [b.id] }),
      buildRunRecord({ id: 'a' as GameId, endedAt: 10, edicts: [a.id] }),
    ];

    expect(achievementEarnerRun(condition, runs)?.id).toBe('b');
    expect(achievementEarnerRun(condition, [runs[0], runs[2]])).toBeUndefined();
  });

  it('never earns a clear of a kind with no edicts', () => {
    seedContent([]);

    expect(
      achievementEarnerRun({ type: 'ClearEdicts', kind: 'Boon' }, [
        buildRunRecord(),
      ]),
    ).toBeUndefined();
  });
});
