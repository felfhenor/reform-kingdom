import { ensureRegion } from '@helpers/content/ensure-region';
import {
  isRegionIntroSeen,
  regionIntroPending,
  regionNameForMap,
} from '@helpers/lore/region-intro';
import type { EncounterId, RegionId } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

function seedRegions(): void {
  seedContent([
    ensureRegion({
      id: 'mire' as RegionId,
      name: 'Craggled Mire',
      mapName: 'CraggledMire',
      description: 'A swamp.',
      seal: { sealEncounterId: 'mire-boss' as EncounterId, parTicks: 100 },
    }),
    ensureRegion({
      id: 'blank' as RegionId,
      name: 'Blank Region',
      mapName: 'Blank',
    }),
  ]);
}

describe('regionNameForMap', () => {
  it('falls back to the map name when no region claims it', () => {
    seedRegions();

    expect(regionNameForMap('CraggledMire')).toBe('Craggled Mire');
    expect(regionNameForMap('Nowhere')).toBe('Nowhere');
  });
});

describe('regionIntroPending', () => {
  it('returns the region until its intro has been seen', () => {
    seedRegions();
    seedGamestate();

    expect(regionIntroPending('CraggledMire')?.name).toBe('Craggled Mire');

    seedGamestate((state) => {
      state.regionIntros['CraggledMire'] = { foundAt: 1000 };
    });

    expect(isRegionIntroSeen('CraggledMire')).toBe(true);
    expect(regionIntroPending('CraggledMire')).toBeUndefined();
  });

  it('skips maps with no region or an empty blurb', () => {
    seedRegions();
    seedGamestate();

    expect(regionIntroPending('Blank')).toBeUndefined();
    expect(regionIntroPending('Nowhere')).toBeUndefined();
  });

  it('never returns a region while intros are skipped', () => {
    seedRegions();
    seedGamestate((state) => {
      state.globalEffectSums.skipRegionIntros = true;
    });

    expect(regionIntroPending('CraggledMire')).toBeUndefined();
  });
});
