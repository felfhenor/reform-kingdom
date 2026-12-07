import { demoteHero, promoteHero } from '@helpers/hero/position-swapping';
import { worldPartyState } from '@helpers/state-game';
import type { Character } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { buildCharacter } from '@/testing/builders';
import { inTick, seedGamestate } from '@/testing/gamestate';

function seedParty(size: number): Character[] {
  const party = Array.from({ length: size }, () => buildCharacter());
  seedGamestate((state) => {
    state.world.party = party;
  });
  return party;
}

function partyIds() {
  return worldPartyState().map((character) => character.id);
}

// `order` lists the seeded heroes' indices in their expected final order.
function expectMove(
  move: (character: Character) => void,
  size: number,
  pick: (party: Character[]) => Character,
  order: number[],
): void {
  const party = seedParty(size);
  inTick(() => move(pick(party)));
  expect(partyIds()).toEqual(order.map((index) => party[index].id));
}

describe('demoteHero', () => {
  it.each([
    [
      'swaps a hero with the one behind it',
      { size: 3, pick: (party: Character[]) => party[0], order: [1, 0, 2] },
    ],
    [
      'leaves the last hero of a smaller party in place',
      { size: 2, pick: (party: Character[]) => party[1], order: [0, 1] },
    ],
    [
      'ignores a hero who is not in the party',
      { size: 2, pick: () => buildCharacter(), order: [0, 1] },
    ],
  ])('%s', (_title, { size, pick, order }) => {
    expectMove(demoteHero, size, pick, order);
  });
});

describe('promoteHero', () => {
  it.each([
    [
      'swaps a hero with the one ahead of it',
      { pick: (party: Character[]) => party[1], order: [1, 0] },
    ],
    [
      'leaves the leader in place',
      { pick: (party: Character[]) => party[0], order: [0, 1] },
    ],
  ])('%s', (_title, { pick, order }) => {
    expectMove(promoteHero, 2, pick, order);
  });
});
