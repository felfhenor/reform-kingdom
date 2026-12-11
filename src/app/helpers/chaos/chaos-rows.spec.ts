import {
  caravanTradesForRun,
  dropsForRun,
  fightsForRun,
} from '@helpers/chaos/chaos-rows';
import { ensureDroppedReward } from '@helpers/content/ensure-helpers-drops';
import type {
  CaravanTrade,
  CollectibleId,
  EncounterFight,
  EquipmentId,
  ItemId,
  MonsterId,
  RecipeId,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import { seedGamestate } from '@/testing/gamestate';

const ruby = 'ruby' as CollectibleId;
const pebble = 'pebble' as CollectibleId;
const ore = 'ore' as ItemId;
const wood = 'wood' as ItemId;
const sword = 'sword' as EquipmentId;
const goblin = 'goblin' as MonsterId;
const wolf = 'wolf' as MonsterId;

function seedChaos(seed = 'seed'): void {
  seedGamestate((state) => {
    state.chaos = {
      seed,
      collectibles: { [ruby]: pebble, [pebble]: ruby },
      monsters: { [goblin]: wolf, [wolf]: goblin },
      items: { [ore]: wood, [wood]: ore },
      equipment: {},
    };
  });
}

const rewards = [
  ensureDroppedReward({ collectibleId: ruby }),
  ensureDroppedReward({ itemId: ore }),
  ensureDroppedReward({ equipmentId: sword }),
  ensureDroppedReward({ recipeId: 'cloak' as RecipeId }),
];

describe('dropsForRun', () => {
  it('returns the content rows themselves when the run has no chaos seed', () => {
    seedChaos('');

    expect(dropsForRun(rewards)).toBe(rewards);
  });

  it('swaps shuffled collectible and item rows, keeping unshuffled rows as they are', () => {
    seedChaos();

    const [collectible, item, equipment, recipe] = dropsForRun(rewards);

    expect(collectible).toMatchObject({ collectibleId: pebble });
    expect(item).toMatchObject({ itemId: wood });
    expect(equipment).toBe(rewards[2]);
    expect(recipe).toBe(rewards[3]);
  });

  it('hands back the same list on repeat reads so computed readers stay stable', () => {
    seedChaos();

    expect(dropsForRun(rewards)).toBe(dropsForRun(rewards));
  });
});

describe('caravanTradesForRun', () => {
  it('swaps what the party buys but not what the trader asks for', () => {
    seedChaos();
    const trades: CaravanTrade[] = [
      { type: 'sell', value: 10, weight: 1, itemId: ore },
      { type: 'buy', value: 10, weight: 1, itemId: ore },
    ];

    const [sell, buy] = caravanTradesForRun(trades);

    expect(sell.itemId).toBe(wood);
    expect(buy).toBe(trades[1]);
  });
});

describe('fightsForRun', () => {
  it('swaps the monsters in each fight', () => {
    seedChaos();
    const fights: EncounterFight[] = [{ monsters: [{ monsterId: goblin }] }];

    expect(fightsForRun(fights)[0].monsters).toEqual([{ monsterId: wolf }]);
  });
});
