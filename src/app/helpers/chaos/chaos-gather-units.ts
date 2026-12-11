import type {
  ChaosGatherUnit,
  GatheringContent,
  GatherResult,
} from '@interfaces';
import { uniq } from 'es-toolkit/compat';

// A result without a levelRequirement yields at every level.
function resultTiers(result: GatherResult, top: number): number[] {
  return result.levelRequirement === undefined
    ? Array.from({ length: top + 1 }, (_, tier) => tier)
    : [result.levelRequirement];
}

// A gap means a level where the material stops, so it isn't safe to count on.
function yieldsThroughTop(tiers: number[], top: number): boolean {
  const lowest = Math.min(...tiers);
  return Array.from({ length: top - lowest + 1 }, (_, i) => lowest + i).every(
    (tier) => tiers.includes(tier),
  );
}

function nodeUnits(gathering: GatheringContent): ChaosGatherUnit[] {
  const top = gathering.levels.length;
  return gathering.gatherResults
    .reduce<ChaosGatherUnit[]>((units, result, index) => {
      const items = result.items.map((item) => item.itemId);
      const linked = units.filter((unit) =>
        unit.items.some((id) => items.includes(id)),
      );
      const merged: ChaosGatherUnit = {
        rows: [
          ...linked.flatMap((unit) => unit.rows),
          { gatheringId: gathering.id, index },
        ],
        items: uniq([...linked.flatMap((unit) => unit.items), ...items]),
        tiers: uniq([
          ...linked.flatMap((unit) => unit.tiers),
          ...resultTiers(result, top),
        ]),
        permanent: false,
      };
      return [...units.filter((unit) => !linked.includes(unit)), merged];
    }, [])
    .map((unit) => ({ ...unit, permanent: yieldsThroughTop(unit.tiers, top) }));
}

export function chaosGatherUnits(
  gatherings: GatheringContent[],
): ChaosGatherUnit[] {
  return gatherings.flatMap(nodeUnits);
}

// A permanent unit needs the same top level, so it stays at the top of its new node.
export function chaosGatherUnitFits(
  unit: ChaosGatherUnit,
  gathering: GatheringContent,
): boolean {
  const highest = Math.max(...unit.tiers);
  return unit.permanent
    ? gathering.levels.length === highest
    : gathering.levels.length >= highest;
}
