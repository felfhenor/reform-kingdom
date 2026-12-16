import { ensureItem } from '@helpers/content/ensure-item';
import { defaultStats } from '@helpers/defaults';
import { StatShorthand } from '@helpers/hero/stat-dimension';
import { itemPreviewDisplay } from '@helpers/item/item-preview';
import {
  filterBySearchWords,
  itemPreviewSearchTerms,
} from '@helpers/item/item-search';
import type { ItemId } from '@interfaces';
import { describe, expect, it } from 'vitest';

const ore = ensureItem({
  id: 'ore' as ItemId,
  name: 'Copper Ore',
  description: 'Shiny.',
  rarity: 'Uncommon',
  infusionStats: { ...defaultStats(), Strength: 1 },
});

describe('itemPreviewSearchTerms', () => {
  it('includes name, description, rarity and non-zero stat labels and shorthands', () => {
    const terms = itemPreviewSearchTerms(itemPreviewDisplay('item', ore));

    expect(terms).toEqual(
      expect.arrayContaining([
        'Copper Ore',
        'Shiny.',
        'Uncommon',
        'Strength',
        StatShorthand.Strength,
      ]),
    );
    expect(terms).not.toContain('Intelligence');
    expect(terms).not.toContain(StatShorthand.Intelligence);
  });
});

describe('filterBySearchWords', () => {
  const entries = ['Copper Ore', 'Iron Ore', 'Copper Bar'];
  const filter = (text: string) =>
    filterBySearchWords(entries, text, (entry) => entry);

  it.each([
    ['returns everything for blank input', { text: '   ', expected: entries }],
    [
      'requires every word, in any order, case-insensitively',
      { text: 'ORE copper', expected: ['Copper Ore'] },
    ],
    [
      'matches partial words',
      { text: 'cop', expected: ['Copper Ore', 'Copper Bar'] },
    ],
  ])('%s', (_title, { text, expected }) => {
    expect(filter(text)).toEqual(expected);
  });
});
