import { ledgerMark } from '@felfhenor/core';
import { ensureCollectibleGate } from '@helpers/content/ensure-collectiblegate';
import { ensureHappening } from '@helpers/content/ensure-happening';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import { ensureCollectible } from '@helpers/content/ensure-item';
import { applyCollectibleGrant } from '@helpers/item/collectibles';
import {
  worldNodeGateBlockers,
  worldNodeGateLostCollectibleIds,
  worldNodeGateUnobtainableIds,
} from '@helpers/world-node/world-node-gate-blocked';
import type {
  CollectibleGateId,
  CollectibleId,
  GameState,
  HappeningId,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { seedWorldNodes } from '@/testing/world';

const ruby = 'ruby' as CollectibleId;
const orb = 'orb' as CollectibleId;
const blocker = { flag: 'letter-traded', collectibleId: orb, description: '-' };

// The orb only comes from a happening choice; the ruby has no listed source.
function seedGate(edit: (state: GameState) => void) {
  seedContent([
    ensureCollectible({ id: ruby, name: 'Ruby' }),
    ensureCollectible({ id: orb, name: 'Orb' }),
    ensureHappening({
      id: 'seal' as HappeningId,
      name: 'Seal',
      kind: 'Choice',
      options: [
        {
          name: 'Break',
          costs: [],
          results: [
            {
              weight: 1,
              description: '',
              rewards: [
                ensureDroppedReward({ collectibleId: orb, chance: 100 }),
              ],
              globalEffects: [],
              setFlags: [],
              removeHappeningIds: [],
              happeningId: '',
            },
          ],
        },
      ],
    }),
    ensureCollectibleGate({
      id: 'gate' as CollectibleGateId,
      name: 'Memory Gateway',
      requiredCollectibleIds: [ruby, orb],
      blockedBy: [blocker],
    }),
  ]);
  const nodes = seedWorldNodes([
    { name: 'Memory Gateway', type: 'CollectibleGate' },
  ]);
  seedGamestate(edit);
  return nodes['Memory Gateway'];
}

function traded(state: GameState): void {
  ledgerMark(state.happenings.flags, 'letter-traded');
}

function noHappenings(state: GameState): void {
  state.globalEffectSums.removedWorldNodeTypes.RandomEvent = true;
}

function holdOrb(state: GameState): void {
  applyCollectibleGrant(state, orb, 1);
}

describe('worldNodeGateBlockers', () => {
  it.each([
    [
      'blocks once the flag is set and the collectible is missing',
      { edits: [traded], expected: [blocker] },
    ],
    ['does not block while the flag is unset', { edits: [], expected: [] }],
    [
      'does not block when the collectible is already held',
      { edits: [traded, holdOrb], expected: [] },
    ],
  ])('%s', (_title, { edits, expected }) => {
    const gate = seedGate((state) => edits.forEach((edit) => edit(state)));

    expect(worldNodeGateBlockers(gate)).toEqual(expected);
  });
});

describe('worldNodeGateUnobtainableIds', () => {
  it.each([
    ['lists nothing in a standard run', { edits: [], expected: [] }],
    [
      'lists a missing requirement whose only source an edict removed',
      { edits: [noHappenings], expected: [orb] },
    ],
    [
      'skips a requirement already held',
      { edits: [noHappenings, holdOrb], expected: [] },
    ],
  ])('%s', (_title, { edits, expected }) => {
    const gate = seedGate((state) => edits.forEach((edit) => edit(state)));

    expect(worldNodeGateUnobtainableIds(gate)).toEqual(expected);
  });
});

describe('worldNodeGateLostCollectibleIds', () => {
  it('lists a collectible once when a flag and an edict both lose it', () => {
    const gate = seedGate((state) => {
      traded(state);
      noHappenings(state);
    });

    expect(worldNodeGateLostCollectibleIds(gate)).toEqual([orb]);
  });
});
