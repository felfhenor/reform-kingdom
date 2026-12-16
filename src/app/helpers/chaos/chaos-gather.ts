import { chaosGatherResolve } from '@helpers/chaos/chaos-gather-run';
import {
  chaosGatherOnHand,
  chaosGatherSupply,
} from '@helpers/chaos/chaos-gather-supply';
import {
  chaosGatherUnitFits,
  chaosGatherUnits,
} from '@helpers/chaos/chaos-gather-units';
import { CHAOS_GATHER_ATTEMPTS } from '@helpers/config';
import { rngChoice, rngShuffle } from '@helpers/rng';
import { isPostFelNode } from '@helpers/world-node/world-node-post-fel';
import {
  worldNodeGathering,
  worldNodesOfType,
} from '@helpers/world-node/world-nodes';
import type {
  ChaosGatherTable,
  ChaosGatherUnit,
  ChaosTable,
  GatheringContent,
  GatheringId,
  ItemId,
} from '@interfaces';
import { compact, groupBy, sortBy, uniqBy } from 'es-toolkit/compat';
import type { PRNG } from 'seedrandom';

// Each map's post-Fel nodes deal among themselves, apart from the rest of the map.
export function chaosGatherMaps(): GatheringContent[][] {
  const entries = sortBy(worldNodesOfType('GatherNode'), [
    'mapName',
    'nodeName',
  ]);
  const byMap = groupBy(
    entries,
    (node) => `${node.mapName}:${isPostFelNode(node)}`,
  );
  return Object.values(byMap).map((mapEntries) =>
    uniqBy(compact(mapEntries.map(worldNodeGathering)), 'id'),
  );
}

// Every level of every node gets some unit first, so no node goes empty; leftovers go anywhere they fit.
function dealMap(
  gatherings: GatheringContent[],
  rng: PRNG,
): ChaosGatherTable | undefined {
  const free = new Set(rngShuffle(chaosGatherUnits(gatherings), rng));
  const dealt = new Map<GatheringId, ChaosGatherUnit[]>(
    gatherings.map((gathering) => [gathering.id, []]),
  );
  const give = (gathering: GatheringContent, unit: ChaosGatherUnit) => {
    dealt.get(gathering.id)?.push(unit);
    free.delete(unit);
  };

  for (const gathering of rngShuffle(gatherings, rng)) {
    for (let tier = 0; tier <= gathering.levels.length; tier++) {
      if (dealt.get(gathering.id)?.some((unit) => unit.tiers.includes(tier))) {
        continue;
      }
      const pick = [...free].find(
        (unit) =>
          unit.tiers.includes(tier) && chaosGatherUnitFits(unit, gathering),
      );
      if (!pick) return undefined;
      give(gathering, pick);
    }
  }
  for (const unit of [...free]) {
    const fits = gatherings.filter((g) => chaosGatherUnitFits(unit, g));
    if (fits.length === 0) return undefined;
    give(rngChoice(fits, rng), unit);
  }

  return Object.fromEntries(
    [...dealt].map(([id, units]) => [
      id,
      sortBy(
        units.flatMap((unit) => unit.rows),
        ['gatheringId', 'index'],
      ),
    ]),
  );
}

export function chaosGatherDevelopable(
  table: ChaosGatherTable,
  items: ChaosTable<ItemId> = {},
): boolean {
  const gatherings = chaosGatherMaps().flat();
  const supply = chaosGatherSupply(gatherings, items);
  const levels = new Map(gatherings.map((g) => [g.id, 0]));
  const have = new Set<ItemId>();
  let changed = true;
  while (changed) {
    changed = false;
    gatherings.forEach((gathering) => {
      const level = levels.get(gathering.id) ?? 0;
      chaosGatherResolve(table, gathering)
        .filter((result) => (result.levelRequirement ?? 0) <= level)
        .forEach((result) =>
          result.items.forEach((item) => have.add(item.itemId)),
        );
      const next = gathering.levels[level];
      if (!next) return;
      if (
        next.costs.every(({ itemId }) =>
          chaosGatherOnHand(supply, have, itemId),
        )
      ) {
        levels.set(gathering.id, level + 1);
        changed = true;
      }
    });
  }
  return gatherings.every((g) => levels.get(g.id) === g.levels.length);
}

export function chaosGatherTable(
  rng: PRNG,
  items: ChaosTable<ItemId> = {},
): ChaosGatherTable {
  const maps = chaosGatherMaps();
  for (let attempt = 0; attempt < CHAOS_GATHER_ATTEMPTS; attempt++) {
    const dealt = maps.map((gatherings) => dealMap(gatherings, rng));
    if (dealt.some((table) => !table)) continue;
    const table: ChaosGatherTable = Object.assign({}, ...dealt);
    if (chaosGatherDevelopable(table, items)) return table;
  }
  return {};
}
