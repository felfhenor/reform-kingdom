import { ensureAffix } from '@helpers/content/ensure-affix';
import { ensureEquipment } from '@helpers/content/ensure-item';
import { ensureJob } from '@helpers/content/ensure-job';
import { burdenedXpMultiplier } from '@helpers/item/curse';
import type {
  AffixId,
  Character,
  EquipmentId,
  EquipmentItemId,
  JobId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { buildCharacter, buildEquipmentItem } from '@/testing/builders';
import { seedContent } from '@/testing/content';

const burdenAffix = ensureAffix({
  id: 'burden' as AffixId,
  fixedOnly: true,
  effects: [{ kind: 'Curse', curse: 'Burdened', value: 20 }],
});
const ring = ensureEquipment({ id: 'ring' as EquipmentId, type: 'Ring' });
const ringJob = ensureJob({
  id: 'ringer' as JobId,
  equippableTypes: ['Ring'],
});

beforeEach(() => seedContent([burdenAffix, ring, ringJob]));

function wearing(affixId: AffixId, overrides: Partial<Character> = {}) {
  const item = buildEquipmentItem(ring.id, {
    id: `worn-${affixId}` as EquipmentItemId,
    affixIds: [affixId],
  });
  const character = buildCharacter({ jobId: ringJob.id, ...overrides });
  return { ...character, equipment: { ...character.equipment, Ring: item } };
}

describe('burdenedXpMultiplier', () => {
  const wearer = wearing(burdenAffix.id);
  const other = buildCharacter();

  it.each([
    ['gives the wearer nothing', wearer, 0],
    ['gives everyone else the curse percent more', other, 1.2],
  ])('%s', (_title, character, expected) => {
    expect(burdenedXpMultiplier([wearer, other], character)).toBe(expected);
  });
});
