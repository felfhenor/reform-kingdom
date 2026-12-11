import { chaosTableInverse } from '@helpers/chaos/chaos-table';
import { getEntriesByType } from '@helpers/content/content';
import {
  baseContentSources,
  isRepeatableSource,
} from '@helpers/item/content-sources';
import type {
  ChaosGatherSupply,
  ChaosTable,
  GatheringContent,
  ItemId,
  RecipeContent,
} from '@interfaces';
import { groupBy } from 'es-toolkit/compat';

export function chaosGatherSupply(
  gatherings: GatheringContent[],
  items: ChaosTable<ItemId>,
): ChaosGatherSupply {
  const recipes = getEntriesByType<RecipeContent>('recipe').filter(
    (recipe) => 'itemId' in recipe.result,
  );
  const byItem = groupBy(recipes, (recipe) =>
    'itemId' in recipe.result ? recipe.result.itemId : '',
  );
  return {
    gathered: new Set(
      gatherings.flatMap((g) =>
        g.gatherResults.flatMap((result) => result.items.map((i) => i.itemId)),
      ),
    ),
    gatherNames: new Set(gatherings.map((g) => g.name)),
    origins: chaosTableInverse(items),
    recipes: new Map(Object.entries(byItem) as [ItemId, RecipeContent[]][]),
  };
}

// Judged where this run hands the item out, since the drop shuffle can turn a monster drop into a one-off reward.
function farmableElsewhere(supply: ChaosGatherSupply, id: ItemId): boolean {
  return baseContentSources({ itemId: supply.origins[id] ?? id }).some(
    (source) =>
      isRepeatableSource(source) &&
      !(source.type === 'node' && supply.gatherNames.has(source.name)),
  );
}

// A crafted cost is only on hand once some recipe's inputs are, all the way down to gathering.
export function chaosGatherOnHand(
  supply: ChaosGatherSupply,
  have: Set<ItemId>,
  id: ItemId,
  visiting: Set<ItemId> = new Set(),
): boolean {
  if (have.has(id) || farmableElsewhere(supply, id)) return true;
  const recipes = supply.recipes.get(id) ?? [];
  if (recipes.length === 0) return !supply.gathered.has(id);
  if (visiting.has(id)) return false;

  const path = new Set([...visiting, id]);
  return recipes.some((recipe) =>
    recipe.requirements.every(
      (requirement) =>
        !('itemId' in requirement) ||
        chaosGatherOnHand(supply, have, requirement.itemId, path),
    ),
  );
}
