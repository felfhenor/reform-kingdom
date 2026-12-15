import type {
  AffixId,
  CollectibleId,
  EdictId,
  EquipmentId,
  EquipmentItem,
  EquipmentItemId,
  ExchangeNodeEquipmentExchange,
  ExchangeNodeId,
  ExchangeNodeItemExchange,
  GameState,
  IsContentItem,
  ItemId,
} from '@interfaces';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/item/affix', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  rollAffixIds: vi.fn(),
}));

import { ensureAffix } from '@helpers/content/ensure-affix';
import { ensureExchangeNode } from '@helpers/content/ensure-exchangenode';
import {
  ensureCollectible,
  ensureEquipment,
  ensureItem,
} from '@helpers/content/ensure-item';
import { defaultGameState } from '@helpers/defaults';
import {
  applyCollectibleExchange,
  applyEquipmentExchange,
  applyItemExchange,
  exchangeArmoryCandidates,
  exchangedEquipmentItem,
  exchangeEdictRewardCollectibleIds,
  exchangeHasInput,
  exchangeIsOffered,
} from '@helpers/exchange/exchange';
import { rollAffixIds } from '@helpers/item/affix';

import { buildEquipmentItem } from '@/testing/builders';
import { seedContent } from '@/testing/content';

describe('exchange', () => {
  const water = ensureItem({ id: 'water' as ItemId, name: 'Purity Water' });
  const horn = ensureItem({ id: 'horn' as ItemId, name: 'Demon Horn' });
  const purifiedHorn = ensureItem({
    id: 'purified-horn' as ItemId,
    name: 'Purified Horn',
  });
  const gem = ensureItem({ id: 'gem' as ItemId, name: 'Gem' });
  const demonSword = ensureEquipment({
    id: 'demon-sword' as EquipmentId,
    name: 'Demonic Sword',
    rarity: 'Rare',
    slots: 2,
  });
  const purifiedSword = ensureEquipment({
    id: 'purified-sword' as EquipmentId,
    name: 'Purified Epee',
    rarity: 'Rare',
    slots: 1,
  });
  const strengthAffix = ensureAffix({
    id: 'strong' as AffixId,
    name: 'of Strength',
    family: 'Strength',
    effects: [{ kind: 'Stat', stat: 'Strength', value: 3 }],
  });
  const well = ensureExchangeNode({
    id: 'well' as ExchangeNodeId,
    name: 'Purification Well',
    exchanges: [
      {
        kind: 'Equipment',
        input: { equipmentId: demonSword.id },
        output: { equipmentId: purifiedSword.id },
        costs: [{ itemId: water.id, required: 10 }],
      },
      {
        kind: 'Item',
        input: { itemId: horn.id, required: 5 },
        output: { itemId: purifiedHorn.id, quantity: 1 },
        costs: [{ itemId: water.id, required: 3 }],
      },
    ],
  });
  const [swordExchange, hornExchange] = well.exchanges as [
    ExchangeNodeEquipmentExchange,
    ExchangeNodeItemExchange,
  ];
  const ironBloodId = 'iron-blood' as EdictId;
  const vow = ensureCollectible({
    id: 'vow' as CollectibleId,
    name: 'Unbroken Vow',
    effects: [{ effectType: 'GainStats', stat: 'Health', value: 20 }],
  });
  const pond = ensureExchangeNode({
    id: 'pond' as ExchangeNodeId,
    name: 'Pond of Memories',
    exchanges: [
      {
        kind: 'Collectible',
        requiredEdictId: ironBloodId,
        output: { collectibleId: vow.id },
        costs: [{ itemId: water.id, required: 2 }],
      },
    ],
  });
  const [vowExchange] = pond.exchanges;
  const map = ensureCollectible({ id: 'map' as CollectibleId, name: 'Map' });
  const cartographer = ensureExchangeNode({
    id: 'cartographer' as ExchangeNodeId,
    name: 'Cartographer',
    exchanges: [
      {
        kind: 'Collectible',
        output: { collectibleId: map.id },
        costs: [{ itemId: water.id, required: 1 }],
      },
    ],
  });
  const [mapExchange] = cartographer.exchanges;

  const content: IsContentItem[] = [
    water,
    horn,
    purifiedHorn,
    gem,
    demonSword,
    purifiedSword,
    strengthAffix,
    well,
    vow,
    pond,
    map,
    cartographer,
  ];

  let itemCounter = 0;
  function swordItem(overrides: Partial<EquipmentItem> = {}): EquipmentItem {
    return buildEquipmentItem(demonSword.id, {
      id: `item-${itemCounter++}` as EquipmentItemId,
      affixIds: [strengthAffix.id],
      ...overrides,
    });
  }

  function stateWith(
    armory: EquipmentItem[],
    materials: Record<string, number> = {},
  ): GameState {
    const state = defaultGameState();
    state.armory = armory;
    Object.entries(materials).forEach(([itemId, quantity]) => {
      state.materials[itemId as ItemId] = { quantity, foundAt: 1 };
    });
    return state;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    seedContent(content);
  });

  describe('exchangedEquipmentItem', () => {
    it('swaps the base while keeping identity, affixes and infusions', () => {
      const item = swordItem({ infusedItemIds: [gem.id] });

      const swapped = exchangedEquipmentItem(item, purifiedSword.id);

      expect(swapped).toEqual({
        ...item,
        equipmentId: purifiedSword.id,
      });
      expect(rollAffixIds).not.toHaveBeenCalled();
    });

    it('drops gems beyond the new base slot count', () => {
      const item = swordItem({ infusedItemIds: [gem.id, gem.id] });

      expect(
        exchangedEquipmentItem(item, purifiedSword.id).infusedItemIds,
      ).toEqual([gem.id]);
    });
  });

  describe('exchangeHasInput', () => {
    it('only counts unequipped armory gear', () => {
      const item = swordItem();

      expect(exchangeHasInput(stateWith([]), swordExchange)).toBe(false);
      expect(exchangeHasInput(stateWith([item]), swordExchange)).toBe(true);
      if (swordExchange.kind !== 'Equipment') throw new Error('bad fixture');
      expect(
        exchangeArmoryCandidates(stateWith([item]), swordExchange),
      ).toEqual([item]);
    });

    it('requires the full item input quantity', () => {
      expect(
        exchangeHasInput(stateWith([], { [horn.id]: 4 }), hornExchange),
      ).toBe(false);
      expect(
        exchangeHasInput(stateWith([], { [horn.id]: 5 }), hornExchange),
      ).toBe(true);
    });
  });

  describe('applyEquipmentExchange', () => {
    it('swaps the armory item in place, spends costs and marks discovery', () => {
      const item = swordItem({ infusedItemIds: [gem.id] });
      const state = stateWith([item], { [water.id]: 10 });

      expect(applyEquipmentExchange(state, well.name, 0, item.id)).toBe('ok');
      expect(state.armory[0]).toEqual({
        ...item,
        equipmentId: purifiedSword.id,
      });
      expect(state.materials[water.id]?.quantity ?? 0).toBe(0);
      expect(state.discoveredEquipment[purifiedSword.id]).toBeDefined();
      expect(rollAffixIds).not.toHaveBeenCalled();
    });

    it('rejects an unaffordable exchange without changing anything', () => {
      const item = swordItem();
      const state = stateWith([item], { [water.id]: 9 });

      expect(applyEquipmentExchange(state, well.name, 0, item.id)).toBe(
        'unaffordable',
      );
      expect(state.armory[0]).toEqual(item);
      expect(state.materials[water.id]?.quantity).toBe(9);
    });

    const sword = swordItem();
    const purified = swordItem({ equipmentId: purifiedSword.id });
    it.each([
      [
        'rejects gear that is not in the armory',
        { armory: [], item: sword, index: 0, expected: 'missing' },
      ],
      [
        'rejects an item that does not match the exchange input',
        { armory: [purified], item: purified, index: 0, expected: 'invalid' },
      ],
      [
        'rejects an exchange index of the wrong kind',
        { armory: [sword], item: sword, index: 1, expected: 'invalid' },
      ],
    ])('%s', (_title, { armory, item, index, expected }) => {
      const state = stateWith(armory, { [water.id]: 10 });

      expect(applyEquipmentExchange(state, well.name, index, item.id)).toBe(
        expected,
      );
    });
  });

  describe('applyItemExchange', () => {
    it('consumes the input and costs, then grants the output', () => {
      const state = stateWith([], { [horn.id]: 6, [water.id]: 3 });

      expect(applyItemExchange(state, well.name, 1)).toBe('ok');
      expect(state.materials[horn.id]?.quantity).toBe(1);
      expect(state.materials[water.id]?.quantity ?? 0).toBe(0);
      expect(state.materials[purifiedHorn.id]?.quantity).toBe(1);
      expect(state.discoveredMaterials[purifiedHorn.id]).toBeDefined();
    });

    it.each([
      [
        'rejects when the input is missing',
        { horns: 4, waters: 3, expected: 'missing' },
      ],
      [
        'rejects when costs are unaffordable',
        { horns: 5, waters: 2, expected: 'unaffordable' },
      ],
    ])('%s', (_title, { horns, waters, expected }) => {
      const state = stateWith([], { [horn.id]: horns, [water.id]: waters });

      expect(applyItemExchange(state, well.name, 1)).toBe(expected);
      expect(state.materials[horn.id]?.quantity).toBe(horns);
    });
  });

  describe('applyCollectibleExchange', () => {
    function pondState(waterOwned = 2, cleared = [ironBloodId]): GameState {
      const state = stateWith([], { [water.id]: waterOwned });
      state.legacyClearedEdicts = cleared;
      return state;
    }

    it('spends costs and grants the collectible once its edict is cleared', () => {
      const state = pondState();

      expect(exchangeIsOffered(state, vowExchange)).toBe(true);
      expect(applyCollectibleExchange(state, pond.name, 0)).toBe('ok');
      expect(state.materials[water.id]?.quantity ?? 0).toBe(0);
      expect(state.collectibles[vow.id]?.quantity).toBe(1);
      expect(state.globalEffectSums.stats.Health).toBe(20);
    });

    it('is not stocked when the Legacy has not cleared its edict', () => {
      const state = pondState(2, []);

      expect(exchangeIsOffered(state, vowExchange)).toBe(false);
      expect(applyCollectibleExchange(state, pond.name, 0)).toBe('invalid');
      expect(state.materials[water.id]?.quantity).toBe(2);
    });

    it('stocks a collectible with no edict without any cleared edict', () => {
      const state = pondState(1, []);

      expect(exchangeIsOffered(state, mapExchange)).toBe(true);
      expect(applyCollectibleExchange(state, cartographer.name, 0)).toBe('ok');
      expect(state.collectibles[map.id]?.quantity).toBe(1);
    });

    it('sells out once owned', () => {
      const state = pondState(4);
      applyCollectibleExchange(state, pond.name, 0);

      expect(exchangeIsOffered(state, vowExchange)).toBe(false);
      expect(applyCollectibleExchange(state, pond.name, 0)).toBe('invalid');
      expect(state.collectibles[vow.id]?.quantity).toBe(1);
    });

    it('rejects when costs are unaffordable', () => {
      const state = pondState(1);

      expect(applyCollectibleExchange(state, pond.name, 0)).toBe(
        'unaffordable',
      );
      expect(state.collectibles[vow.id]).toBeUndefined();
    });
  });

  it('keeps a post-Fel output off the list until Fel falls', () => {
    const forgetter = ensureCollectible({
      id: 'forgetter' as CollectibleId,
      name: 'Memory of the Forgetter',
    });
    seedContent([
      ...content,
      forgetter,
      ensureItem({ ...purifiedHorn, postFel: true }),
    ]);
    const state = stateWith([], { [horn.id]: 5 });

    expect(exchangeIsOffered(state, hornExchange)).toBe(false);

    state.collectibles[forgetter.id] = { quantity: 1, foundAt: 1 };
    expect(exchangeIsOffered(state, hornExchange)).toBe(true);
  });

  it('lists only collectibles sold behind an edict as edict rewards', () => {
    expect([...exchangeEdictRewardCollectibleIds()]).toEqual([vow.id]);
  });
});
