import { getEntry } from '@helpers/content/content';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureGlobalEffect } from '@helpers/content/ensure-globaleffect';
import { ensureHappening } from '@helpers/content/ensure-happening';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import { ensureEquipment, ensureItem } from '@helpers/content/ensure-item';
import { applyHappeningChoice } from '@helpers/happening/happening-choice';
import { happeningConditionMet } from '@helpers/happening/happening-condition';
import { isHappeningAvailable } from '@helpers/happening/happening-pick';
import { nodeContentKey } from '@helpers/happening/happening-slot';
import { applyGlobalEffectAdd } from '@helpers/hero/global-effect-state';
import { newEquipmentItem } from '@helpers/item/equipment';
import { armoryOverflowCapForState } from '@helpers/kingdom/armory-global-effects';
import {
  gamestate,
  happeningsState,
  updateGamestate,
} from '@helpers/state-game';
import type {
  EncounterId,
  EquipmentId,
  GameState,
  GlobalEffectId,
  HappeningChoiceApplied,
  HappeningContent,
  HappeningId,
  ItemId,
  WorldNodeEntry,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';
import { locationOf, seedWorldNodes } from '@/testing/world';

const CART = 'cart' as HappeningId;
const gold = ensureItem({ id: 'gold' as ItemId, name: 'Gold Coin' });
const ring = ensureEquipment({ id: 'ring' as EquipmentId, name: 'Ring' });
const blessing = ensureGlobalEffect({
  id: 'blessing' as GlobalEffectId,
  name: 'Blessing',
});
const encounter = ensureEncounter({
  id: 'bandits' as EncounterId,
  name: 'Bandits',
});
const ambush = ensureHappening({
  id: 'ambush' as HappeningId,
  name: 'Ambush',
  encounterId: encounter.id,
});
const other = ensureHappening({ id: 'other' as HappeningId, name: 'Other' });
const owner = ensureHappening({
  id: 'owner' as HappeningId,
  name: 'Owner',
  kind: 'Choice',
  maps: ['TestMap'],
  spawnConditions: [{ kind: 'HappeningFlag', flag: 'helped' }],
  spawnInPlace: true,
});

function choice(onResolve: HappeningContent['onResolve'] = 'Remove') {
  return ensureHappening({
    id: CART,
    name: 'Cart',
    poolCooldown: 100,
    kind: 'Choice',
    onResolve,
    options: [
      {
        name: 'Search',
        costs: [],
        results: [
          {
            weight: 1,
            description: '',
            rewards: [
              ensureDroppedReward({
                itemId: gold.id,
                min: 100,
                max: 100,
                chance: 100,
              }),
            ],
            globalEffects: [],
            setFlags: [],
            removeHappeningIds: [],
            happeningId: '',
          },
        ],
      },
      {
        name: 'Help',
        costs: [{ itemId: gold.id, required: 50 }],
        results: [
          {
            weight: 1,
            description: '',
            rewards: [],
            globalEffects: [{ globalEffectId: blessing.id, duration: 100 }],
            setFlags: ['helped'],
            removeHappeningIds: [other.id],
            happeningId: '',
          },
        ],
      },
      {
        name: 'Fight',
        costs: [],
        results: [
          {
            weight: 1,
            description: '',
            rewards: [],
            globalEffects: [],
            setFlags: [],
            removeHappeningIds: [],
            happeningId: ambush.id,
          },
        ],
      },
      {
        name: 'Loot',
        costs: [],
        results: [
          {
            weight: 1,
            description: '',
            rewards: [
              ensureDroppedReward({ equipmentId: ring.id, chance: 100 }),
              ensureDroppedReward({ equipmentId: ring.id, chance: 100 }),
            ],
            globalEffects: [],
            setFlags: [],
            removeHappeningIds: [],
            happeningId: '',
          },
        ],
      },
    ],
  });
}

let slots: Record<string, WorldNodeEntry>;
function slotName(): string {
  return slots['Slot'].nodeName;
}

function farName(): string {
  return slots['Far'].nodeName;
}

function seed(
  edit: (state: GameState) => void = () => {},
  onResolve?: HappeningContent['onResolve'],
  extra: HappeningContent[] = [],
): void {
  seedContent([
    ...extra,
    gold,
    ring,
    blessing,
    encounter,
    ambush,
    other,
    choice(onResolve),
  ]);
  seedGamestate((state) => {
    state.world.currentLocation = locationOf(slots['Slot']);
    state.happenings.active[slotName()] = {
      happeningId: CART,
      spawnedAtTick: 0,
    };
    state.happenings.active[farName()] = {
      happeningId: other.id,
      spawnedAtTick: 0,
    };
    edit(state);
  });
}

function choose(optionIndex: number): HappeningChoiceApplied {
  let applied: HappeningChoiceApplied = {
    outcome: 'invalid',
    drops: [],
    removedSlots: [],
  };
  inTick(() =>
    updateGamestate((state) => {
      applied = applyHappeningChoice(state, slotName(), optionIndex);
      return state;
    }),
  );
  return applied;
}

beforeEach(() => {
  slots = seedWorldNodes([
    { name: 'Slot', type: 'RandomEvent', x: 2 },
    { name: 'Far', type: 'RandomEvent', x: 6 },
  ]);
});

describe('applyHappeningChoice', () => {
  it('grants a reward result and resolves the choice', () => {
    seed();

    expect(choose(0).outcome).toBe('ok');
    expect(gamestate().materials[gold.id]?.quantity).toBe(100);
    expect(happeningsState().active[slotName()]).toBeUndefined();
    expect(happeningsState().removed[CART]).toBeDefined();
  });

  it('refuses an unaffordable option and stays', () => {
    seed();

    expect(choose(1).outcome).toBe('unaffordable');
    expect(happeningsState().active[slotName()]).toBeDefined();
  });

  it('refuses away from the slot', () => {
    seed((state) => (state.world.currentLocation = locationOf(slots['Far'])));

    expect(choose(0).outcome).toBe('invalid');
  });

  it('applies effects, flags and removals', () => {
    seed((state) => (state.materials[gold.id] = { quantity: 50, foundAt: 1 }));

    const applied = choose(1);
    expect(applied.removedSlots).toEqual([
      { slotName: farName(), happeningId: other.id },
    ]);
    expect(gamestate().globalEffects.map((effect) => effect.id)).toEqual([
      blessing.id,
    ]);
    expect(happeningsState().flags['helped']).toBeDefined();
    expect(happeningsState().flagSlots['helped']).toBe(slotName());
    expect(happeningsState().removed[other.id]).toBeDefined();
    expect(happeningsState().active[farName()]).toBeUndefined();
  });

  it('spawns an in-place follow-up in the same write', () => {
    const gift = (state: GameState) =>
      (state.materials[gold.id] = { quantity: 50, foundAt: 1 });
    seed(gift, undefined, [owner]);

    expect(choose(1).spawnedId).toBe(owner.id);
    expect(happeningsState().active[slotName()]?.happeningId).toBe(owner.id);
  });

  it('refreshes an effect the party already has', () => {
    seed((state) => {
      state.materials[gold.id] = { quantity: 50, foundAt: 1 };
      applyGlobalEffectAdd(state, blessing.id, 5, 0);
    });

    choose(1);
    const copies = gamestate().globalEffects.filter(
      (effect) => effect.id === blessing.id,
    );
    expect(copies.map((effect) => effect.expiresAtTick)).toEqual([100]);
  });

  it('hands the slot to its fight, so choosing again does nothing', () => {
    seed();

    expect(choose(2).outcome).toBe('ok');
    expect(happeningsState().active[slotName()]?.happeningId).toBe(ambush.id);
    expect(nodeContentKey(slotName())).toBe(encounter.id);
    expect(happeningsState().resolved[CART]).toBeDefined();
    expect(choose(2).outcome).toBe('invalid');
  });

  it('refuses before rolling when the armory lacks room for every drop', () => {
    seed((state) => {
      state.armory = Array.from(
        { length: armoryOverflowCapForState(state) - 1 },
        () => newEquipmentItem(ring.id),
      );
    });

    expect(choose(3).outcome).toBe('full');
    expect(happeningsState().active[slotName()]).toBeDefined();
  });

  it('stays resolved but in the pool with ReturnToPool', () => {
    seed(() => {}, 'ReturnToPool');

    choose(0);
    expect(happeningsState().resolved[CART]).toBeDefined();
    expect(happeningsState().removed[CART]).toBeUndefined();
  });

  it('waits out its poolCooldown before it can spawn again', () => {
    seed((state) => (state.clock.numTicks = 10), 'ReturnToPool');

    choose(0);
    const cart = getEntry<HappeningContent>(CART)!;
    expect(happeningsState().cooldownUntil[CART]).toBe(110);
    expect(isHappeningAvailable(gamestate(), cart)).toBe(false);

    const later = seedGamestate((state) => {
      state.happenings = { ...gamestate().happenings };
      state.clock.numTicks = 110;
    });
    expect(isHappeningAvailable(later, cart)).toBe(true);
  });

  it('is unavailable while random events are removed this run', () => {
    seed((state) => {
      state.globalEffectSums.removedWorldNodeTypes.RandomEvent = true;
    });
    expect(
      isHappeningAvailable(gamestate(), getEntry<HappeningContent>(CART)!),
    ).toBe(false);
  });

  it('is unavailable while the fight it handed off is still on the map', () => {
    seed(() => {}, 'ReturnToPool');

    choose(2);
    expect(
      isHappeningAvailable(gamestate(), getEntry<HappeningContent>(CART)!),
    ).toBe(false);
  });
});

describe('HappeningFlag conditions', () => {
  it('hold once a choice sets the flag', () => {
    const condition = { kind: 'HappeningFlag' as const, flag: 'helped' };
    expect(happeningConditionMet(seedGamestate(), condition)).toBe(false);

    const state = seedGamestate(
      (s) => (s.happenings.flags['helped'] = { foundAt: 1 }),
    );
    expect(happeningConditionMet(state, condition)).toBe(true);
  });
});
