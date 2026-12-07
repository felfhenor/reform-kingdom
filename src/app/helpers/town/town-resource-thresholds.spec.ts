import { ensureTown } from '@helpers/content/ensure-town';
import { townMaterialAtOrAboveThreshold } from '@helpers/town/town-resource-thresholds';
import type {
  ItemId,
  TownContent,
  TownId,
  TownMaterialThreshold,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import { buildTownNodeState } from '@/testing/builders';
import { seedGamestate } from '@/testing/gamestate';

const oreId = 'copper-ore' as ItemId;

function town(
  thresholds: Partial<TownMaterialThreshold>[],
  id = 'larsia',
): TownContent {
  return ensureTown({
    id: id as TownId,
    name: id,
    materialThresholds: thresholds,
  });
}

function seedOre(content: TownContent, ore: number): void {
  seedGamestate((state) => {
    state.world.towns[content.id] = buildTownNodeState({
      materials: { [oreId]: ore },
    });
  });
}

describe('townMaterialAtOrAboveThreshold', () => {
  it('is reached at the cap, and never for an uncapped item', () => {
    const capped = town([{ itemId: oreId, maxQuantity: 200 }]);

    seedOre(capped, 199);
    expect(townMaterialAtOrAboveThreshold(capped, oreId)).toBe(false);

    seedOre(capped, 200);
    expect(townMaterialAtOrAboveThreshold(capped, oreId)).toBe(true);

    const uncapped = town([]);
    seedOre(uncapped, 99_999);
    expect(townMaterialAtOrAboveThreshold(uncapped, oreId)).toBe(false);
  });
});
