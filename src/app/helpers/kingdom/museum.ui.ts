import { chaosCollectibleOrigin } from '@helpers/chaos/chaos-ids';
import { getEntriesByType, getEntry } from '@helpers/content/content';
import { isRecipeDropGated } from '@helpers/crafting/recipe-drop-gated';
import { isRecipeDiscovered } from '@helpers/crafting/recipes';
import {
  exchangeEdictRewardCollectibleIds,
  exchangeIsCollectibleAvailableThisRun,
} from '@helpers/exchange/exchange';
import { t } from '@helpers/i18n/i18n';
import {
  contentDescription,
  contentName,
  contentNameById,
  contentText,
} from '@helpers/i18n/i18n-content';
import { isMaterialDiscovered } from '@helpers/item';
import { getCollectibleSource } from '@helpers/item/collectible-source';
import {
  getCollectibleQuantity,
  isCollectibleDiscovered,
} from '@helpers/item/collectibles';
import { isEquipmentDiscovered } from '@helpers/kingdom/armory';
import {
  equipmentSources,
  isCollectibleSourceKnown,
  itemSources,
  recipeSources,
} from '@helpers/kingdom/museum';
import { isContentRevealed } from '@helpers/lore/post-fel';
import {
  globalEffectSumsState,
  legacyClearedEdictsState,
} from '@helpers/state-game';
import {
  worldNodeDisplayName,
  worldNodeLocationHint,
} from '@helpers/world-node/world-nodes';
import type {
  CaravanTraderContent,
  CaravanTraderId,
  CollectibleContent,
  CollectibleId,
  CollectibleSource,
  EquipmentContent,
  ItemContent,
  MuseumCollectibleEntry,
  MuseumDiscoverableMultipleSources,
  MuseumEquipmentEntry,
  MuseumItemEntry,
  MuseumRecipeEntry,
  RecipeContent,
} from '@interfaces';
import { orderBy } from 'es-toolkit/compat';

export function museumCollectibleEntry(
  collectible: CollectibleContent,
): MuseumCollectibleEntry {
  const discovered = isCollectibleDiscovered(collectible.id);
  const discoveredButNotMade =
    !discovered && isEdictRewardStockedThisRun(collectible.id);

  return {
    collectible,
    discovered,
    discoveredButNotMade,
    quantity: getCollectibleQuantity(collectible.id),
    source: museumCollectibleSource(
      collectible.id,
      discovered || discoveredButNotMade,
    ),
  };
}

// The Legacy already earned these, so they're known from the start of the run.
function isEdictRewardStockedThisRun(collectibleId: CollectibleId): boolean {
  return (
    exchangeEdictRewardCollectibleIds().has(collectibleId) &&
    exchangeIsCollectibleAvailableThisRun(
      legacyClearedEdictsState(),
      collectibleId,
    )
  );
}

// Includes undiscovered collectibles (quantity: 0) so the museum can render them as silhouettes.
// Edict rewards this run's Legacy can't stock are left out entirely.
export function getMuseumCollectibleEntries(): MuseumCollectibleEntry[] {
  const cleared = legacyClearedEdictsState();
  const entries = getEntriesByType<CollectibleContent>('collectible')
    .filter(
      (collectible) =>
        isContentRevealed(collectible) &&
        (isCollectibleDiscovered(collectible.id) ||
          exchangeIsCollectibleAvailableThisRun(cleared, collectible.id)),
    )
    .map(museumCollectibleEntry);

  return orderBy(entries, [(entry) => contentName(entry.collectible)], ['asc']);
}

function traderCategory(traderId: CaravanTraderId): string {
  const trader = getEntry<CaravanTraderContent>(traderId);
  return trader ? contentText(trader, 'category') : '';
}

// Node sources always hint their region; other unknown sources stay hidden, except an unmet trader is hinted at without a name.
function museumCollectibleSource(
  collectibleId: CollectibleId,
  known: boolean,
): CollectibleSource | undefined {
  // Hints where this run hands it out, not where content puts it.
  const source = getCollectibleSource(chaosCollectibleOrigin(collectibleId));
  if (!source) return undefined;
  if (source.type === 'node') {
    return { type: 'node', name: worldNodeLocationHint(source.name) };
  }
  if (known || isCollectibleSourceKnown(source)) return source;

  return source.type === 'trader'
    ? {
        ...source,
        name: t('museum.unmetTrader', {
          category: traderCategory(source.traderId),
        }),
      }
    : undefined;
}

function collectibleSourceName(source: CollectibleSource): string {
  if (source.type === 'crafting') {
    return t('museum.craftingSource', {
      tradeskill:
        contentNameById(source.tradeskillId) ?? t('museum.unknownTradeskill'),
      level: source.tradeskillLevel,
    });
  }

  return source.name;
}

export function museumCollectibleSourceLabel({
  source,
}: MuseumCollectibleEntry): string | undefined {
  return collectibleSourceName(
    source ?? { type: 'node', name: t('museum.unknownSource') },
  );
}

function textIncludes(value: string, text: string): boolean {
  return value.toLowerCase().includes(text);
}

// Shared search-box behaviour: trims/lowercases the query and returns everything when it is empty.
function filterMuseumEntries<T>(
  entries: T[],
  searchText: string,
  matches: (entry: T, text: string) => boolean,
): T[] {
  const text = searchText.trim().toLowerCase();
  if (text === '') return entries;

  return entries.filter((entry) => matches(entry, text));
}

// Undiscovered entries only match on their sources, never their name.
function filterByNameAndSources<T extends MuseumDiscoverableMultipleSources>(
  entries: T[],
  searchText: string,
  name: (entry: T) => string,
): T[] {
  return filterMuseumEntries(
    entries,
    searchText,
    (entry, text) =>
      (entry.discovered && textIncludes(name(entry), text)) ||
      entry.sourceNodeNames.some((sourceName) =>
        textIncludes(sourceName, text),
      ),
  );
}

export function filterMuseumCollectibleEntries(
  entries: MuseumCollectibleEntry[],
  searchText: string,
): MuseumCollectibleEntry[] {
  return filterMuseumEntries(entries, searchText, (entry, text) => {
    if (
      entry.source &&
      textIncludes(collectibleSourceName(entry.source), text)
    ) {
      return true;
    }
    if (!entry.discovered && !entry.discoveredButNotMade) return false;

    return (
      textIncludes(contentName(entry.collectible), text) ||
      textIncludes(contentDescription(entry.collectible), text)
    );
  });
}

// Undiscovered entries only list sources the player has already found.
function knownSourceNames(
  sources: CollectibleSource[],
  discovered: boolean,
): string[] {
  return sources
    .filter((source) => discovered || isCollectibleSourceKnown(source))
    .map((source) =>
      source.type === 'node'
        ? worldNodeDisplayName(source.name)
        : collectibleSourceName(source),
    );
}

export function recipeKnownSourceNames(recipe: RecipeContent): string[] {
  return knownSourceNames(
    recipeSources(recipe.id),
    isRecipeDiscovered(recipe.id),
  );
}

// Only drop-gated recipes are shown - level-learned recipes have no discovery to track.
export function getMuseumRecipeEntries(): MuseumRecipeEntry[] {
  const recipes = getEntriesByType<RecipeContent>('recipe').filter(
    (recipe) => isContentRevealed(recipe) && isRecipeDropGated(recipe.id),
  );

  const entries = recipes.map((recipe) => {
    const discovered = isRecipeDiscovered(recipe.id);

    return {
      recipe,
      discovered,
      sourceNodeNames: knownSourceNames(recipeSources(recipe.id), discovered),
      tokenUnlockCost:
        discovered || globalEffectSumsState().tradeskillsDisabled
          ? undefined
          : recipe.tokenUnlockCost,
      discoveredButNotMade: false,
    };
  });

  return orderBy(entries, [(entry) => entry.recipe.name], ['asc']);
}

export function getMuseumItemEntries(): MuseumItemEntry[] {
  const items = getEntriesByType<ItemContent>('item').filter(
    (i) => !i.unobtainable && !i.keyItem && isContentRevealed(i),
  );

  const entries = items.map((item) => {
    const discovered = isMaterialDiscovered(item.id);
    const sourceNodeNames = knownSourceNames(itemSources(item.id), discovered);

    return {
      item,
      discovered,
      sourceNodeNames,
      discoveredButNotMade: !!sourceNodeNames.find((n) =>
        n.includes('Crafting'),
      ),
    };
  });

  return orderBy(entries, [(entry) => entry.item.name], ['asc']);
}

export function getMuseumEquipmentEntries(): MuseumEquipmentEntry[] {
  const equipment = getEntriesByType<EquipmentContent>('equipment').filter(
    (item) => isContentRevealed(item),
  );

  const entries = equipment.map((item) => {
    const discovered = isEquipmentDiscovered(item.id);
    const sourceNodeNames = knownSourceNames(
      equipmentSources(item.id),
      discovered,
    );

    return {
      equipment: item,
      discovered,
      sourceNodeNames,
      discoveredButNotMade: !!sourceNodeNames.find((n) =>
        n.includes('Crafting'),
      ),
    };
  });

  return orderBy(entries, [(entry) => entry.equipment.name], ['asc']);
}

export function filterMuseumRecipeEntries(
  entries: MuseumRecipeEntry[],
  searchText: string,
): MuseumRecipeEntry[] {
  return filterByNameAndSources(entries, searchText, (e) =>
    contentName(e.recipe),
  );
}

export function filterMuseumItemEntries(
  entries: MuseumItemEntry[],
  searchText: string,
): MuseumItemEntry[] {
  return filterByNameAndSources(entries, searchText, (e) =>
    contentName(e.item),
  );
}

export function filterMuseumEquipmentEntries(
  entries: MuseumEquipmentEntry[],
  searchText: string,
): MuseumEquipmentEntry[] {
  return filterByNameAndSources(entries, searchText, (e) =>
    contentName(e.equipment),
  );
}
