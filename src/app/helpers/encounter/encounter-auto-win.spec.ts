// @vitest-environment jsdom
import type * as LootHelper from '@helpers/item/loot';
import type * as RngHelper from '@helpers/rng';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@helpers/commission/commission-kill-progress');
vi.mock('@helpers/decree/auto-mode-state');
vi.mock('@helpers/item/drop-pity');
vi.mock('@helpers/kingdom/bestiary');
vi.mock('@helpers/task/task-progress');
vi.mock('@helpers/item/loot', async (importOriginal) => ({
  ...(await importOriginal<typeof LootHelper>()),
  rollDroppedRewards: vi.fn(),
}));
vi.mock('@helpers/rng', async (importOriginal) => {
  const actual = await importOriginal<typeof RngHelper>();
  return { ...actual, rngNumberRange: vi.fn(actual.rngNumberRange) };
});

import { GOLD_COIN_NAME, INTIMIDATION_COOLDOWN_TICKS } from '@helpers/config';
import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { ensureItem } from '@helpers/content/ensure-item';
import { ensureMonster } from '@helpers/content/ensure-monster';
import { encounterTryIntimidate } from '@helpers/encounter/encounter-auto-win';
import { dropPityRollCompletionRewards } from '@helpers/item/drop-pity';
import { rollDroppedRewards } from '@helpers/item/loot';
import { monsterRecordKill } from '@helpers/kingdom/bestiary';
import { rngNumberRange } from '@helpers/rng';
import { gamestate, worldPartyState } from '@helpers/state-game';
import type {
  Character,
  EncounterContent,
  EncounterId,
  ItemId,
  MonsterId,
  ResolvedDrop,
} from '@interfaces';

import { seedContent } from '@/testing/content';
import { inTick, seedGamestate } from '@/testing/gamestate';
import { abilityJobContent, buildAbilityHero } from '@/testing/job-ability';

const nodeName = 'Field Ruins';
const warriorJob = abilityJobContent('Warrior', [
  ['Intimidation', 1, -15],
  ['Intimidation', 25, -12],
]);
const goblin = ensureMonster({ id: 'goblin' as MonsterId, name: 'Goblin' });
const gold = ensureItem({ id: 'gold' as ItemId, name: GOLD_COIN_NAME });
const peltItem = ensureItem({ id: 'pelt' as ItemId, name: 'Pelt' });
const chestItem = ensureItem({ id: 'chest' as ItemId, name: 'Chest' });
const pelt: ResolvedDrop = { kind: 'Item', itemId: peltItem.id, quantity: 1 };
const chest: ResolvedDrop = { kind: 'Item', itemId: chestItem.id, quantity: 1 };

function encounter(maxLevel: number): EncounterContent {
  return ensureEncounter({
    id: 'field-ruins' as EncounterId,
    name: nodeName,
    levelRange: { min: 1, max: maxLevel },
    fights: [
      { monsters: [{ monsterId: goblin.id }] },
      { monsters: [{ monsterId: goblin.id }] },
    ],
  });
}

function seed(
  party: Character[],
  edit: (state: ReturnType<typeof gamestate>) => void = () => undefined,
): void {
  seedGamestate((state) => {
    state.clock.numTicks = 100;
    state.world.party = party;
    edit(state);
  });
}

function tryAt(content: EncounterContent) {
  return inTick(() => encounterTryIntimidate(content, nodeName));
}

beforeEach(() => {
  vi.clearAllMocks();
  seedContent([goblin, gold, ...warriorJob]);
});

describe('encounterTryIntimidate', () => {
  it("compares the encounter's max level to the Warrior's own level + offset", () => {
    seed([buildAbilityHero('Warrior', 20)]);

    expect(tryAt(encounter(6))).toBe(false);
    expect(tryAt(encounter(5))).toBe(true);
  });

  it('never intimidates a forced-manual encounter', () => {
    seed([buildAbilityHero('Warrior', 30)]);

    expect(tryAt({ ...encounter(1), manualCombat: true })).toBe(false);
  });

  it('is never possible without a Warrior', () => {
    seed([]);

    expect(tryAt(encounter(1))).toBe(false);
  });

  it('blocks a second auto-win until the cooldown has passed', () => {
    seed([buildAbilityHero('Warrior', 30)], (state) => {
      state.world.intimidationLastTick =
        state.clock.numTicks - INTIMIDATION_COOLDOWN_TICKS + 1;
    });
    expect(tryAt(encounter(1))).toBe(false);

    seed([buildAbilityHero('Warrior', 30)], (state) => {
      state.world.intimidationLastTick =
        state.clock.numTicks - INTIMIDATION_COOLDOWN_TICKS;
    });
    expect(tryAt(encounter(1))).toBe(true);
    expect(gamestate().world.intimidationLastTick).toBe(100);
  });

  it('grants every fight its full rewards without touching the party or combat', () => {
    const warrior = buildAbilityHero('Warrior', 30, {}, { hp: 40, ep: 10 });
    seed([warrior]);
    const content = encounter(1);
    seedContent([goblin, gold, content, peltItem, chestItem, ...warriorJob]);
    vi.mocked(rollDroppedRewards).mockReturnValue([pelt]);
    vi.mocked(dropPityRollCompletionRewards).mockReturnValue([chest]);

    tryAt(content);

    expect(gamestate().runStats.fightsWon).toBe(content.fights.length);
    expect(gamestate().materials[peltItem.id]?.quantity).toBe(
      content.fights.length,
    );
    expect(gamestate().materials[chestItem.id]?.quantity).toBe(1);
    expect(worldPartyState()[0]).toMatchObject({ hp: 40, ep: 10 });
    expect(gamestate().world.combat).toBeUndefined();
  });

  it('fights every fight at one level, rolled once', () => {
    seed([buildAbilityHero('Warrior', 30)]);
    const content = encounter(18);
    seedContent([goblin, gold, content, ...warriorJob]);

    tryAt(content);

    const levelRolls = vi
      .mocked(rngNumberRange)
      .mock.calls.filter(([min, max]) => min === 1 && max === 18);
    const killLevels = vi.mocked(monsterRecordKill).mock.calls.map((c) => c[1]);
    expect(levelRolls).toHaveLength(1);
    expect(killLevels).toHaveLength(2);
    expect(new Set(killLevels).size).toBe(1);
  });
});
