import { ensureTown } from '@helpers/content/ensure-town';
import { defaultGameState } from '@helpers/defaults';
import {
  applyTownMaterialDelta,
  depositCommissionRequirementsToTown,
  townDefaultMaterials,
} from '@helpers/town/town-materials';
import type {
  EquipmentId,
  GameState,
  ItemId,
  MonsterId,
  TownId,
  TownMaterials,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import { buildTownNodeState } from '@/testing/builders';

const townId = 'larsia' as TownId;
const ore = 'copper-ore' as ItemId;

function stateWith(materials: TownMaterials): GameState {
  const state = defaultGameState();
  state.world.towns[townId] = buildTownNodeState({ materials });
  return state;
}

function materialsOf(state: GameState) {
  return state.world.towns[townId].materials;
}

describe('applyTownMaterialDelta', () => {
  it('adds to the stash, dropping an entry once it runs out', () => {
    const state = stateWith({});

    applyTownMaterialDelta(state, townId, ore, 5);
    applyTownMaterialDelta(state, townId, ore, 3);
    expect(materialsOf(state)).toEqual({ [ore]: 8 });

    applyTownMaterialDelta(state, townId, ore, -10);
    expect(materialsOf(state)).toEqual({});
  });
});

describe('depositCommissionRequirementsToTown', () => {
  it('stashes item requirements only', () => {
    const state = stateWith({ [ore]: 3 });

    depositCommissionRequirementsToTown(state, townId, [
      { itemId: ore, quantity: 5 },
      { equipmentId: 'sword' as EquipmentId, quantity: 1 },
      { monsterId: 'wolf' as MonsterId, quantity: 1, progress: 1 },
    ]);

    expect(materialsOf(state)).toEqual({ [ore]: 8 });
  });
});

describe('townDefaultMaterials', () => {
  it('starts the stash from each threshold with a positive default', () => {
    const town = ensureTown({
      materialThresholds: [
        { itemId: ore, default: 30 },
        { itemId: 'amber' as ItemId },
      ],
    });

    expect(townDefaultMaterials(town)).toEqual({ [ore]: 30 });
  });
});
