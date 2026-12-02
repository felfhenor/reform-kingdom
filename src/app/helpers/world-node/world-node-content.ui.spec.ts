import { ensureEncounter } from '@helpers/content/ensure-encounternode';
import { i18nLayersApply } from '@helpers/i18n/i18n';
import { worldNodeDescription } from '@helpers/world-node/world-node-content.ui';
import type { EncounterId } from '@interfaces';
import { afterEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { i18nLanguageLayer, i18nResetToEnglish } from '@/testing/i18n';
import { seedWorldNodes } from '@/testing/world';

afterEach(() => i18nResetToEnglish());

describe('worldNodeDescription', () => {
  it('uses the translated content description', () => {
    seedContent([
      ensureEncounter({
        id: 'Old Ruins' as EncounterId,
        name: 'Old Ruins',
        description: 'Crumbling.',
      }),
    ]);
    const { 'Old Ruins': entry } = seedWorldNodes([
      { name: 'Old Ruins', type: 'ExploreNode' },
    ]);
    expect(worldNodeDescription(entry)).toBe('Crumbling.');

    i18nLayersApply([
      i18nLanguageLayer({
        content: { encounter: { 'Old Ruins': { description: 'En ruine.' } } },
      }),
    ]);
    expect(worldNodeDescription(entry)).toBe('En ruine.');
  });
});
