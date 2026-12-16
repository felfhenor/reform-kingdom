import { chaosMonsterTable } from '@helpers/chaos/chaos-monsters';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import { ensureCollectible } from '@helpers/content/ensure-item';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { ensureRegion } from '@helpers/content/ensure-region';
import { rngSeeded } from '@helpers/rng';
import type {
  CollectibleId,
  EncounterFightMonster,
  EncounterId,
  MonsterId,
  RegionId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';

const monsterIds = [
  'slime',
  'rat',
  'wyrm',
  'golem',
  'spider-queen',
  'mire-king',
  'mimic',
  'fel',
  'lich',
  'warden',
] as MonsterId[];
const [
  slime,
  rat,
  wyrm,
  golem,
  spiderQueen,
  mireKing,
  mimic,
  fel,
  lich,
  warden,
] = monsterIds;
const seeds = Array.from({ length: 30 }, (_, index) => `seed-${index}`);

function encounter(
  id: string,
  level: number,
  fights: (MonsterId | EncounterFightMonster)[][],
) {
  return ensureEncounter({
    id: id as EncounterId,
    name: id,
    levelRange: { min: level, max: level },
    fights: fights.map((monsters) => ({
      monsters: monsters.map((entry) =>
        typeof entry === 'string' ? { monsterId: entry } : entry,
      ),
    })),
  });
}

function shuffledIds(): Set<string> {
  return new Set(
    seeds.flatMap((seed) => Object.keys(chaosMonsterTable(rngSeeded(seed)))),
  );
}

beforeEach(() => {
  const forgetting = ensureCollectible({
    id: 'forgetting' as CollectibleId,
    name: 'Memory of the Forgetter',
  });
  seedContent([
    ...monsterIds.map((id) => ensureMonster({ id, name: id })),
    forgetting,
    encounter('field', 2, [[slime, rat, { monsterId: mimic, chance: 5 }]]),
    encounter('peak', 34, [[wyrm, golem]]),
    encounter('den', 4, [[slime, slime, rat, rat]]),
    encounter('vault', 4, [[warden]]),
    encounter('tower', 3, [[rat], [slime, spiderQueen]]),
    encounter('nexus', 5, [[slime], [rat, mireKing]]),
    {
      ...encounter('fane', 60, [[fel]]),
      completionRewards: [
        ensureDroppedReward({ collectibleId: forgetting.id, chance: 100 }),
      ],
    },
    encounter('crypt', 61, [[lich]]),
    ensureRegion({
      id: 'carrina' as RegionId,
      seal: { sealEncounterId: 'tower' as EncounterId, parTicks: 1 },
    }),
    ensureRegion({
      id: 'mire' as RegionId,
      seal: { sealEncounterId: 'nexus' as EncounterId, parTicks: 1 },
    }),
  ]);
});

describe('chaosMonsterTable', () => {
  it('swaps monsters only with others of the same level band', () => {
    const groups = [
      [slime, rat],
      [wyrm, golem],
    ];
    const entries = seeds.flatMap((seed) =>
      Object.entries(chaosMonsterTable(rngSeeded(seed))),
    );

    groups.forEach((group) => {
      expect(entries.some(([from]) => group.includes(from as MonsterId))).toBe(
        true,
      );
    });
    expect(
      entries.every(([from, to]) =>
        groups.some(
          (group) =>
            group.includes(from as MonsterId) &&
            group.includes(to as MonsterId),
        ),
      ),
    ).toBe(true);
  });

  it.each([
    ['keeps a seal boss met nowhere else in place', spiderQueen],
    ['keeps a second seal boss in place', mireKing],
    ['keeps a chance-rolled bonus spawn in place', mimic],
    ['keeps the final encounter monsters in place', fel],
    ['never swaps a lone monster into a crowded fight', warden],
  ])('%s', (_title, monsterId) => {
    expect(shuffledIds().has(monsterId)).toBe(false);
  });

  it('shuffles post-Fel monsters only among themselves', () => {
    const [shade, wisp] = ['shade', 'wisp'] as MonsterId[];
    seedContent([
      ...[slime, rat].map((id) => ensureMonster({ id, name: id })),
      ...[shade, wisp].map((id) =>
        ensureMonster({ id, name: id, postFel: true }),
      ),
      encounter('field', 2, [[slime], [rat], [shade], [wisp]]),
    ]);
    const sides = [
      [slime, rat],
      [shade, wisp],
    ];
    const entries = seeds.flatMap((seed) =>
      Object.entries(chaosMonsterTable(rngSeeded(seed))),
    );

    expect(entries.some(([from]) => from === shade)).toBe(true);
    expect(
      entries.every(([from, to]) =>
        sides.some(
          (side) =>
            side.includes(from as MonsterId) && side.includes(to as MonsterId),
        ),
      ),
    ).toBe(true);
  });
});
