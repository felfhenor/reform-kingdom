import {
  ensureEncounter,
  ensureEncounterRandom,
} from '@helpers/content/ensure-encounternode';
import { ensureHappening } from '@helpers/content/ensure-happening';
import { ensureCollectible } from '@helpers/content/ensure-item';
import { ensureMonster } from '@helpers/content/ensure-monster';
import {
  isContentRevealed,
  isPostFelHappeningEncounter,
  isPostFelNodeContent,
  revealedCreaturePool,
} from '@helpers/lore/post-fel';
import type {
  CollectibleId,
  EncounterId,
  HappeningId,
  MonsterId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

const forgetterId = 'forgetter' as CollectibleId;
const relicId = 'relic' as CollectibleId;
const shardId = 'shard' as CollectibleId;
const goblinId = 'goblin' as MonsterId;
const wraithId = 'wraith' as MonsterId;

function seedFel(defeated: boolean): void {
  seedGamestate((state) => {
    if (defeated) state.collectibles[forgetterId] = { quantity: 1, foundAt: 1 };
  });
}

function pool(gate: CollectibleId[]) {
  return ensureEncounterRandom({
    name: 'Wilds',
    invisibleUntilCollectibleIdsFound: gate,
    creaturePool: [
      { monsterId: goblinId, weight: 1 },
      { monsterId: wraithId, weight: 1 },
    ],
  });
}

beforeEach(() => {
  seedContent([
    ensureCollectible({ id: forgetterId, name: 'Memory of the Forgetter' }),
    ensureCollectible({ id: relicId, name: 'Relic' }),
    ensureCollectible({ id: shardId, name: 'Shard', postFel: true }),
    ensureMonster({ id: goblinId, name: 'Goblin' }),
    ensureMonster({ id: wraithId, name: 'Wraith', postFel: true }),
  ]);
});

describe('isContentRevealed', () => {
  it.each([
    ['always shows pre-Fel content', false, false, true],
    ['hides post-Fel content while Fel stands', true, false, false],
    ['shows post-Fel content once Fel falls', true, true, true],
  ])('%s', (_title, postFel, defeated, expected) => {
    seedFel(defeated);
    expect(isContentRevealed({ postFel })).toBe(expected);
  });
});

describe('isPostFelNodeContent', () => {
  it.each([
    ['an ungated node is pre-Fel', [], false],
    ['a node gated on a pre-Fel collectible is pre-Fel', [relicId], false],
    ['a node gated on the Forgetter is post-Fel', [forgetterId], true],
    ['a node gated on a post-Fel collectible is post-Fel', [shardId], true],
  ])('%s', (_title, gate, expected) => {
    expect(
      isPostFelNodeContent({ invisibleUntilCollectibleIdsFound: gate }),
    ).toBe(expected);
  });
});

describe('revealedCreaturePool', () => {
  it.each([
    ['drops post-Fel monsters from a pre-Fel node', [], false, [goblinId]],
    [
      'keeps post-Fel monsters on a pre-Fel node once Fel falls',
      [],
      true,
      [goblinId, wraithId],
    ],
    [
      'keeps the whole pool on a post-Fel node so it never rolls empty',
      [forgetterId],
      false,
      [goblinId, wraithId],
    ],
  ])('%s', (_title, gate, defeated, expected) => {
    seedFel(defeated);
    expect(
      revealedCreaturePool(pool(gate)).map((row) => row.monsterId),
    ).toEqual(expected);
  });
});

describe('isPostFelHappeningEncounter', () => {
  it.each([
    ['an encounter no happening starts is pre-Fel', [], false],
    [
      'an encounter only post-Fel happenings start is post-Fel',
      [true, true],
      true,
    ],
    [
      'an encounter any pre-Fel happening starts is pre-Fel',
      [true, false],
      false,
    ],
  ])('%s', (_title, users: boolean[], expected) => {
    const encounter = ensureEncounter({
      id: 'remnant' as EncounterId,
      name: 'Remnant',
    });
    seedContent([
      encounter,
      ...users.map((postFel, index) =>
        ensureHappening({
          id: `sighting-${index}` as HappeningId,
          name: `Sighting ${index}`,
          kind: 'Fight',
          encounterId: encounter.id,
          postFel,
        }),
      ),
    ]);
    expect(isPostFelHappeningEncounter(encounter)).toBe(expected);
  });
});
