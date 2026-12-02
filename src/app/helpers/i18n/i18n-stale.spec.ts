import { contentSnapshotBase } from '@helpers/content/content';
import { i18nStaleDrop, i18nStaleFields } from '@helpers/i18n/i18n-stale';
import type { IsContentItem } from '@interfaces';
import { afterEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { i18nLanguageLayer } from '@/testing/i18n';

const shrine = {
  id: 'shrine',
  name: 'Shrine',
  __type: 'shrine',
  description: 'Old.',
  levels: [{ legend: 'First.' }, { legend: 'Second.' }],
} as unknown as IsContentItem;
const other = {
  id: 'other',
  name: 'Other',
  __type: 'shrine',
  description: 'Kept.',
} as unknown as IsContentItem;

afterEach(() => {
  seedContent([]);
  contentSnapshotBase();
});

describe('i18nStaleFields', () => {
  it('lists only the fields a mod changed, nested ones by index, with their new English', () => {
    seedContent([shrine, other]);
    contentSnapshotBase();
    seedContent([
      { ...shrine, levels: [{ legend: 'First.' }, { legend: 'Changed.' }] },
      other,
    ] as IsContentItem[]);

    expect(i18nStaleFields()).toEqual({
      shrine: { Shrine: { 'levels.1.legend': 'Changed.' } },
    });
  });
});

describe('i18nStaleDrop', () => {
  const layer = i18nLanguageLayer({
    content: {
      shrine: {
        Shrine: {
          description: 'Vieux.',
          'levels.0.legend': 'Premier.',
          'levels.1.legend': 'Second.',
        },
      },
    },
  });

  it('drops only the stale lines', () => {
    const dropped = i18nStaleDrop(layer, {
      shrine: { Shrine: { 'levels.1.legend': 'Changed.' } },
    });

    expect(dropped.content['shrine']['Shrine']).toEqual({
      description: 'Vieux.',
      'levels.0.legend': 'Premier.',
    });
  });

  it('keeps a line already translated from the new English', () => {
    const fromNew = {
      ...layer,
      sources: { shrine: { Shrine: { 'levels.1.legend': 'Changed.' } } },
    };

    expect(
      i18nStaleDrop(fromNew, {
        shrine: { Shrine: { 'levels.1.legend': 'Changed.' } },
      }),
    ).toBe(fromNew);
  });

  it('hands back the same layer when nothing in it is stale', () => {
    expect(i18nStaleDrop(layer, {})).toBe(layer);
    expect(
      i18nStaleDrop(layer, { shrine: { Other: { description: 'X' } } }),
    ).toBe(layer);
  });
});
