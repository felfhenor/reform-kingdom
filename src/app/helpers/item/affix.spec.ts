import type * as RngHelper from '@helpers/rng';

vi.mock('@helpers/rng', async (importOriginal) => {
  const actual = await importOriginal<typeof RngHelper>();
  return { ...actual, rngChoiceWeighted: vi.fn(actual.rngChoiceWeighted) };
});

import { ensureAffix } from '@helpers/content/ensure-affix';
import { ensureEquipment } from '@helpers/content/ensure-item';
import {
  affixCanRollOn,
  affixEffectSum,
  affixRollWeight,
  equipmentItemAffixEffects,
  equipmentItemAffixes,
  equipmentItemDisplayName,
  equipmentItemMiscAffixDescriptions,
  rollAffixIds,
  rollDropAffixIds,
} from '@helpers/item/affix';
import { rngChoiceWeighted } from '@helpers/rng';
import type {
  AffixEffect,
  AffixId,
  DropRarity,
  EquipmentId,
  EquipmentItem,
  EquipmentItemType,
  EquipmentSkillId,
  TradeskillId,
} from '@interfaces';
import { AffixCountByRarity } from '@interfaces';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildEquipmentItem } from '@/testing/builders';
import { seedContent } from '@/testing/content';

const strengthAffix = ensureAffix({
  id: 'affix-str' as AffixId,
  name: 'of Strength',
  levelRequirement: 1,
  rarity: 'Common',
  family: 'Strength',
  position: 'Suffix',
  effects: [{ kind: 'Stat', stat: 'Strength', value: 3 }],
});

const luckAffix = ensureAffix({
  id: 'affix-luck' as AffixId,
  name: 'of Luck',
  levelRequirement: 1,
  rarity: 'Common',
  family: 'Luck',
  position: 'Suffix',
  effects: [{ kind: 'Stat', stat: 'Luck', value: 3 }],
});

const weakeningAffix = ensureAffix({
  id: 'affix-weak' as AffixId,
  name: 'Weakening',
  levelRequirement: 1,
  rarity: 'Common',
  family: 'Strength',
  position: 'Prefix',
  effects: [{ kind: 'Stat', stat: 'Strength', value: -5 }],
});

const agilityPrefixAffix = ensureAffix({
  id: 'affix-agi' as AffixId,
  name: 'Swift',
  levelRequirement: 1,
  rarity: 'Common',
  family: 'Agility',
  position: 'Prefix',
  effects: [{ kind: 'Stat', stat: 'Agility', value: 3 }],
});

const fluxAffix = ensureAffix({
  id: 'affix-flux' as AffixId,
  name: 'Prismatic',
  levelRequirement: 20,
  rarity: 'Mystical',
  family: 'FluxPrismatic',
  position: 'Prefix',
  fluxOnly: true,
  gearSlots: ['Weapon'],
  effects: [{ kind: 'ElementalBoon', element: 'Fire', value: 15 }],
});

function gear(
  rarity: DropRarity,
  levelRequirement: number,
  type: EquipmentItemType = 'Sword',
) {
  return ensureEquipment({ rarity, levelRequirement, type });
}

describe('rollDropAffixIds', () => {
  const curseAffix = ensureAffix({
    id: 'affix-curse' as AffixId,
    name: 'Dulling',
    levelRequirement: 1,
    rarity: 'Common',
    family: 'Curse',
    position: 'Prefix',
    effects: [{ kind: 'Stat', stat: 'Intelligence', value: -2 }],
  });

  beforeEach(() => {
    vi.mocked(rngChoiceWeighted).mockReset();
    seedContent([curseAffix, strengthAffix, agilityPrefixAffix]);
  });

  it('rolls a curse on top of the extra normal affixes, never a second curse', () => {
    vi.mocked(rngChoiceWeighted)
      .mockReturnValueOnce(curseAffix)
      .mockReturnValueOnce(strengthAffix)
      .mockReturnValueOnce(agilityPrefixAffix);

    expect(rollDropAffixIds(gear('Uncommon', 5), true, 1)).toEqual([
      curseAffix.id,
      strengthAffix.id,
      agilityPrefixAffix.id,
    ]);
    expect(vi.mocked(rngChoiceWeighted).mock.calls[0][0]).toEqual([curseAffix]);
    expect(vi.mocked(rngChoiceWeighted).mock.calls[1][0]).not.toContain(
      curseAffix,
    );
  });

  it('still rolls the extra normal affix when no curse fits the gear', () => {
    seedContent([strengthAffix]);
    vi.mocked(rngChoiceWeighted)
      .mockReturnValueOnce(undefined)
      .mockReturnValueOnce(strengthAffix);

    expect(rollDropAffixIds(gear('Common', 5), true, 1)).toEqual([
      strengthAffix.id,
    ]);
  });

  it('rolls extra normal affixes without a curse', () => {
    vi.mocked(rngChoiceWeighted).mockReturnValueOnce(strengthAffix);

    expect(rollDropAffixIds(gear('Common', 5), false, 1)).toEqual([
      strengthAffix.id,
    ]);
    expect(rngChoiceWeighted).toHaveBeenCalledTimes(1);
  });
});

describe('rollAffixIds', () => {
  beforeEach(() => {
    vi.mocked(rngChoiceWeighted).mockReset();
    seedContent([strengthAffix, luckAffix]);
  });

  it.each<[string, DropRarity]>([
    ['rolls AffixCountByRarity affixes for Common rarity', 'Common'],
    ['rolls AffixCountByRarity affixes for Uncommon rarity', 'Uncommon'],
  ])('%s', (_title, rarity) => {
    const prefixes = Array.from({ length: 5 }, (_, index) =>
      ensureAffix({
        id: `affix-prefix-${index}` as AffixId,
        levelRequirement: 1,
        family: `Prefix${index}`,
        position: 'Prefix',
      }),
    );
    seedContent(prefixes);
    vi.mocked(rngChoiceWeighted).mockImplementation((pool) => pool[0]);

    expect(rollAffixIds(gear(rarity, 1))).toHaveLength(
      AffixCountByRarity[rarity],
    );
  });

  it('keeps Curse-family affixes out of the pool when curses are disallowed', () => {
    const curseAffix = ensureAffix({
      id: 'affix-curse' as AffixId,
      levelRequirement: 1,
      family: 'Curse',
    });
    seedContent([curseAffix, strengthAffix]);
    vi.mocked(rngChoiceWeighted).mockReturnValueOnce(strengthAffix);

    expect(rollAffixIds(gear('Uncommon', 1), false, false)).toEqual([
      strengthAffix.id,
    ]);
    expect(vi.mocked(rngChoiceWeighted).mock.calls[0][0]).toEqual([
      strengthAffix,
    ]);
  });

  it('excludes an already-rolled family from subsequent rolls', () => {
    seedContent([agilityPrefixAffix, weakeningAffix, strengthAffix]);
    vi.mocked(rngChoiceWeighted)
      .mockReturnValueOnce(weakeningAffix)
      .mockReturnValueOnce(agilityPrefixAffix);

    expect(rollAffixIds(gear('Rare', 1))).toEqual([
      weakeningAffix.id,
      agilityPrefixAffix.id,
    ]);
    // Weakening is a Prefix, so only the shared Strength family rules out the Strength suffix.
    expect(rngChoiceWeighted).toHaveBeenNthCalledWith(
      2,
      [agilityPrefixAffix],
      expect.any(Function),
      expect.anything(),
    );
  });

  it('stops rolling once the picker returns nothing (pool exhausted)', () => {
    vi.mocked(rngChoiceWeighted)
      .mockReturnValueOnce(strengthAffix)
      .mockReturnValueOnce(undefined);

    expect(rollAffixIds(gear('Legendary', 1))).toEqual([strengthAffix.id]);
    expect(rngChoiceWeighted).toHaveBeenCalledTimes(2);
  });

  it('never rolls more than one Suffix-position affix, excluding remaining suffixes from later rolls even across different families', () => {
    seedContent([strengthAffix, luckAffix, agilityPrefixAffix]);
    vi.mocked(rngChoiceWeighted)
      .mockReturnValueOnce(strengthAffix)
      .mockReturnValueOnce(undefined);

    expect(rollAffixIds(gear('Legendary', 1))).toEqual([strengthAffix.id]);
    // luckAffix is a different family but still a Suffix, so only the Prefix stays eligible.
    expect(rngChoiceWeighted).toHaveBeenNthCalledWith(
      2,
      [agilityPrefixAffix],
      expect.any(Function),
      expect.anything(),
    );
  });
});

describe('fixed affixes', () => {
  const fixedGear = ensureEquipment({
    rarity: 'Legendary',
    levelRequirement: 1,
    type: 'Sword',
    fixedAffixIds: [luckAffix.id, strengthAffix.id],
  });

  it.each([
    ['a fresh roll', () => rollAffixIds(fixedGear)],
    ['a reforge roll', () => rollAffixIds(fixedGear, true)],
    ['a cursed drop', () => rollDropAffixIds(fixedGear, true, 2)],
  ])('keeps the listed affixes on %s', (_title, roll) => {
    seedContent([strengthAffix, luckAffix]);
    expect(roll()).toEqual([luckAffix.id, strengthAffix.id]);
  });

  it('never rolls a fixed-only affix onto other gear', () => {
    const unique = ensureAffix({ ...strengthAffix, fixedOnly: true });
    expect(affixCanRollOn(unique, gear('Legendary', 50), true)).toBe(false);
  });
});

describe('affixCanRollOn', () => {
  it('gates by item level on drops and reforges alike', () => {
    expect(affixCanRollOn(fluxAffix, gear('Rare', 19), true)).toBe(false);
    expect(affixCanRollOn(fluxAffix, gear('Rare', 20), true)).toBe(true);
  });

  it('keeps flux-only affixes off fresh drops', () => {
    expect(affixCanRollOn(fluxAffix, gear('Rare', 20), false)).toBe(false);
  });

  it('matches by any slot the item type fills', () => {
    expect(affixCanRollOn(fluxAffix, gear('Rare', 20, 'Mace'), true)).toBe(
      true,
    );
    const offhandAffix = ensureAffix({
      ...fluxAffix,
      gearSlots: ['Offhand'],
    });
    expect(affixCanRollOn(offhandAffix, gear('Rare', 20, 'Bow'), true)).toBe(
      true,
    );
    expect(affixCanRollOn(offhandAffix, gear('Rare', 20, 'Sword'), true)).toBe(
      false,
    );
  });

  it('matches by exact item type when one is listed', () => {
    const trinketAffix = ensureAffix({
      ...fluxAffix,
      gearSlots: [],
      gearTypes: ['Trinket'],
    });
    expect(
      affixCanRollOn(trinketAffix, gear('Rare', 20, 'Trinket'), true),
    ).toBe(true);
    expect(
      affixCanRollOn(trinketAffix, gear('Rare', 20, 'Accessory'), true),
    ).toBe(false);
  });

  it('rolls anywhere when unrestricted', () => {
    expect(affixCanRollOn(strengthAffix, gear('Rare', 1, 'Arrow'), false)).toBe(
      true,
    );
  });
});

describe('affixRollWeight', () => {
  it('boosts flux-only affixes only on a reforge', () => {
    const plainAffix = ensureAffix({ ...fluxAffix, fluxOnly: false });
    const dropWeight = affixRollWeight(fluxAffix, false);

    expect(affixRollWeight(fluxAffix, true)).toBeGreaterThan(dropWeight);
    expect(affixRollWeight(plainAffix, true)).toBe(dropWeight);
    expect(affixRollWeight(plainAffix, false)).toBe(dropWeight);
  });
});

function buildItem(affixIds: AffixId[]): EquipmentItem {
  return buildEquipmentItem('sword' as EquipmentId, { affixIds });
}

describe('equipmentItemAffixEffects', () => {
  it('combines effects from multiple affixes on the same item', () => {
    const multiEffectAffix = ensureAffix({
      ...strengthAffix,
      effects: [
        { kind: 'Stat', stat: 'Strength', value: 3 },
        { kind: 'Resistance', tag: 'Stun', value: 5 },
      ],
    });
    seedContent([multiEffectAffix, luckAffix]);

    expect(
      equipmentItemAffixEffects(buildItem([multiEffectAffix.id, luckAffix.id])),
    ).toEqual([...multiEffectAffix.effects, ...luckAffix.effects]);
  });
});

describe('equipmentItemDisplayName', () => {
  it('composes a prefix and a suffix on the same item around the base name', () => {
    seedContent([weakeningAffix, luckAffix]);

    expect(
      equipmentItemDisplayName(
        buildItem([weakeningAffix.id, luckAffix.id]),
        'Copper Ring',
      ),
    ).toBe('Weakening Copper Ring of Luck');
  });

  it('returns the bare base name when the item has no affixes', () => {
    expect(equipmentItemDisplayName(buildItem([]), 'Copper Ring')).toBe(
      'Copper Ring',
    );
  });
});

describe('equipmentItemAffixes', () => {
  it('resolves affixIds to their content, skipping ones that no longer exist', () => {
    seedContent([strengthAffix]);

    expect(
      equipmentItemAffixes(buildItem([strengthAffix.id, 'missing' as AffixId])),
    ).toEqual([strengthAffix]);
  });
});

const stunResistEffect: AffixEffect = {
  kind: 'Resistance',
  tag: 'Stun',
  value: 5,
};
const slowResistEffect: AffixEffect = {
  kind: 'Resistance',
  tag: 'StatDown',
  value: 2,
};
const strengthStatEffect: AffixEffect = {
  kind: 'Stat',
  stat: 'Strength',
  value: 3,
};
const grantSkillEffect: AffixEffect = {
  kind: 'GrantSkill',
  skillId: 'skill-1' as EquipmentSkillId,
};

describe('affixEffectSum', () => {
  it('sums the value of every effect of the given kind', () => {
    expect(
      affixEffectSum(
        [stunResistEffect, slowResistEffect, strengthStatEffect],
        'Resistance',
      ),
    ).toBe(7);
  });

  it('further narrows with the optional matches predicate', () => {
    expect(
      affixEffectSum(
        [stunResistEffect, slowResistEffect],
        'Resistance',
        (effect) => effect.tag === 'Stun',
      ),
    ).toBe(5);
  });

  it('treats an effect kind without a value field (GrantSkill) as 0', () => {
    expect(affixEffectSum([grantSkillEffect], 'GrantSkill')).toBe(0);
  });
});

describe('equipmentItemMiscAffixDescriptions', () => {
  it('includes the description of an affix whose effect has no dedicated display (CaravanBuyDiscount)', () => {
    const discountAffix = ensureAffix({
      ...strengthAffix,
      id: 'affix-discount' as AffixId,
      description: 'Discounts caravan purchases.',
      effects: [{ kind: 'CaravanBuyDiscount', value: 10 }],
    });
    seedContent([discountAffix]);

    expect(
      equipmentItemMiscAffixDescriptions(buildItem([discountAffix.id])),
    ).toEqual([discountAffix.description]);
  });

  it('excludes an affix whose only effects already have a dedicated display (Stat)', () => {
    seedContent([strengthAffix]);

    expect(
      equipmentItemMiscAffixDescriptions(buildItem([strengthAffix.id])),
    ).toEqual([]);
  });

  it('excludes an affix whose only effect now has a dedicated display (GatherYield)', () => {
    const gatherAffix = ensureAffix({
      ...strengthAffix,
      id: 'affix-gather' as AffixId,
      description: 'Yields more Woodworking materials when gathering.',
      effects: [
        {
          kind: 'GatherYield',
          tradeskillId: 'Woodworking' as TradeskillId,
          value: 1,
        },
      ],
    });
    seedContent([gatherAffix]);

    expect(
      equipmentItemMiscAffixDescriptions(buildItem([gatherAffix.id])),
    ).toEqual([]);
  });

  it('excludes an affix whose only effect now has a dedicated display (MonsterTypeDamage)', () => {
    const slayingAffix = ensureAffix({
      ...strengthAffix,
      id: 'affix-slaying' as AffixId,
      description: 'Increases damage dealt to Demon enemies by 20%.',
      effects: [{ kind: 'MonsterTypeDamage', monsterType: 'Demon', value: 20 }],
    });
    seedContent([slayingAffix]);

    expect(
      equipmentItemMiscAffixDescriptions(buildItem([slayingAffix.id])),
    ).toEqual([]);
  });
});
