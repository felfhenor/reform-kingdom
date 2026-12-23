import {
  categoryMessageLog,
  collectibleDropHtml,
  equipmentDropHtml,
  ITEM_ICON_TOKEN,
  itemDropHtml,
} from '@helpers/combat/combat-log';
import { MAX_CRAFTABLE_CAP } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import {
  consumeRequirement,
  reservedEquipmentIdsFor,
  splitReservedEquipment,
} from '@helpers/crafting/crafting-reserved-equipment';
import { recipeCraftTime } from '@helpers/crafting/recipe-craft-time';
import { recipeKingdomRequirements } from '@helpers/crafting/recipe-requirements';
import {
  recipeResultQuantity,
  recipeResultRollSucceeds,
} from '@helpers/crafting/recipe-result';
import { isRecipeAvailable } from '@helpers/crafting/recipes';
import {
  tradeskillBuilding,
  tradeskillBuildingIn,
  tradeskillIdForName,
  tradeskillMaxQueueSize,
  tradeskillRollCraftXp,
} from '@helpers/crafting/tradeskill';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { t } from '@helpers/i18n/i18n';
import { contentName, contentNameById } from '@helpers/i18n/i18n-content';
import {
  collectiblesAdd,
  isCollectibleDiscovered,
} from '@helpers/item/collectibles';
import {
  addMaterial,
  getMaterialQuantity,
  goldCoinId,
} from '@helpers/item/materials';
import { armoryGet, armoryHasRoom } from '@helpers/kingdom/armory';
import {
  armoryAddLootDrop,
  equipmentAutoSells,
} from '@helpers/kingdom/loot-filter';
import { rngUuid } from '@helpers/rng';
import { runStatsRecordCraft } from '@helpers/run-stats/run-stats';
import { updateGamestate } from '@helpers/state-game';
import { taskRecordCraft } from '@helpers/task/task-progress';
import type {
  CollectibleContent,
  CraftQueueEntry,
  CraftQueueEntryId,
  EquipmentItem,
  ItemContent,
  LootDropOutcome,
  RecipeContent,
  RecipeId,
  RecipeRequirement,
  RecipeRequirementEquipment,
  RecipeRequirementItem,
  Tradeskill,
  TradeskillBuildingState,
} from '@interfaces';
import { ALL_TRADESKILLS } from '@interfaces';
import { clamp } from 'es-toolkit/compat';

export function requirementAvailable(
  requirement: RecipeRequirementItem | RecipeRequirementEquipment,
): number {
  if ('itemId' in requirement) return getMaterialQuantity(requirement.itemId);

  return armoryGet().filter(
    (item) => item.equipmentId === requirement.equipmentId,
  ).length;
}

function requirementNeeded(
  requirement: RecipeRequirementItem | RecipeRequirementEquipment,
): number {
  return 'itemId' in requirement ? requirement.quantity : 1;
}

function isConsumedRequirement(
  requirement: RecipeRequirement,
): requirement is RecipeRequirementItem | RecipeRequirementEquipment {
  return !('collectibleId' in requirement);
}

function recipeResultCollectibleId(recipe: RecipeContent) {
  return 'collectibleId' in recipe.result
    ? recipe.result.collectibleId
    : undefined;
}

// A recipe that crafts a collectible can only ever be crafted once - blocked
// once the collectible is already owned, or already sitting in the queue
// (so a batch can't queue two before the first even finishes).
export function isUniqueCollectibleResultBlocked(
  recipe: RecipeContent,
  tradeskill: Tradeskill,
): boolean {
  const collectibleId = recipeResultCollectibleId(recipe);
  if (!collectibleId) return false;

  if (isCollectibleDiscovered(collectibleId)) return true;

  return tradeskillBuilding(tradeskill).queue.some(
    (entry) => entry.recipeId === recipe.id,
  );
}

// Resource-based ceiling from item/equipment requirements, gated to 0 if any
// collectible requirement (a possession gate, not consumed) is unmet, and
// capped to at most 1 if the recipe's result is itself a unique collectible.
export function craftMaxCraftableQuantity(
  recipe: RecipeContent,
  tradeskill: Tradeskill,
): number {
  const requirements = recipeKingdomRequirements(recipe);
  const collectibleGateUnmet = requirements.some(
    (requirement) =>
      'collectibleId' in requirement &&
      !isCollectibleDiscovered(requirement.collectibleId),
  );
  if (collectibleGateUnmet) return 0;

  const consumedRequirements = requirements
    .filter(isConsumedRequirement)
    .filter((requirement) => requirementNeeded(requirement) > 0);

  const resourcesConsumed =
    Math.min(
      ...consumedRequirements.map((requirement) =>
        Math.floor(
          requirementAvailable(requirement) / requirementNeeded(requirement),
        ),
      ),
    ) ?? 0;

  // Math.min() of nothing is Infinity - nothing limits it, so fall back to the batch cap.
  const safeResourceLimit =
    resourcesConsumed === Infinity
      ? MAX_CRAFTABLE_CAP
      : Number.isFinite(resourcesConsumed)
        ? resourcesConsumed
        : 0;

  if (isUniqueCollectibleResultBlocked(recipe, tradeskill)) return 0;
  if (recipeResultCollectibleId(recipe)) return Math.min(safeResourceLimit, 1);

  return safeResourceLimit;
}

// Resources can exceed what a single queue entry holds.
export function craftMaxQueueableQuantity(maxCraftable: number): number {
  return Math.min(maxCraftable, MAX_CRAFTABLE_CAP);
}

// A recipe can have a later entry with room even if an earlier one is already capped.
export function findStackableEntryIndex(
  queue: CraftQueueEntry[],
  recipeId: RecipeId,
): number {
  return queue.findIndex(
    (entry) =>
      entry.recipeId === recipeId && entry.quantityTotal < MAX_CRAFTABLE_CAP,
  );
}

// Once the queue has no open slot, only a stack (not a new entry) can be queued - 0 means it can't.
function queueableQuantity(
  building: TradeskillBuildingState,
  tradeskill: Tradeskill,
  recipeId: RecipeId,
  quantity: number,
  maxCraftable: number,
): number {
  const requested = clamp(
    Math.floor(quantity),
    1,
    craftMaxQueueableQuantity(maxCraftable),
  );

  const hasOpenSlot =
    building.queue.length < tradeskillMaxQueueSize(building.level, tradeskill);
  if (hasOpenSlot) return requested;

  const existingIndex = findStackableEntryIndex(building.queue, recipeId);
  if (existingIndex === -1) return 0;

  const headroom =
    MAX_CRAFTABLE_CAP - building.queue[existingIndex].quantityTotal;
  return Math.min(requested, headroom);
}

// Splits across two entries when a single stack would cross MAX_CRAFTABLE_CAP.
function applyQueueStack(
  queue: CraftQueueEntry[],
  recipe: RecipeContent,
  quantity: number,
  reserved: EquipmentItem[],
): CraftQueueEntry[] {
  const existingIndex = findStackableEntryIndex(queue, recipe.id);
  const headroom =
    existingIndex === -1
      ? 0
      : MAX_CRAFTABLE_CAP - queue[existingIndex].quantityTotal;
  const stacked = Math.min(quantity, headroom);
  const overflow = quantity - stacked;
  const { taken, rest } = splitReservedEquipment(
    reserved,
    reservedEquipmentIdsFor(recipe, stacked),
  );

  const stackedQueue =
    stacked > 0
      ? queue.map((entry, i) =>
          i === existingIndex
            ? {
                ...entry,
                quantityTotal: entry.quantityTotal + stacked,
                reservedEquipment: [...entry.reservedEquipment, ...taken],
              }
            : entry,
        )
      : queue;

  if (overflow <= 0) return stackedQueue;

  return [
    ...stackedQueue,
    {
      id: rngUuid() as CraftQueueEntryId,
      recipeId: recipe.id,
      quantityTotal: overflow,
      quantityCompleted: 0,
      ticksIntoCraft: 0,
      reservedEquipment: rest,
    } satisfies CraftQueueEntry,
  ];
}

// Reserves materials/equipment for the full batch up front (so a queued
// craft can never fail mid-way through for lack of resources), then queues
// the entry. `quantity` is clamped to what's actually craftable.
export function craftQueueStart(
  tradeskill: Tradeskill,
  recipeId: RecipeId,
  quantity: number,
): boolean {
  const recipe = getEntry<RecipeContent>(recipeId);
  const tradeskillId = tradeskillIdForName(tradeskill);
  if (!recipe || !tradeskillId || recipe.tradeskillId !== tradeskillId) {
    return false;
  }
  if (!isRecipeAvailable(recipe)) return false;

  const building = tradeskillBuilding(tradeskill);

  const maxCraftable = craftMaxCraftableQuantity(recipe, tradeskill);
  if (maxCraftable <= 0) return false;

  const clampedQuantity = queueableQuantity(
    building,
    tradeskill,
    recipeId,
    quantity,
    maxCraftable,
  );
  if (clampedQuantity <= 0) return false;

  updateGamestate((state) => {
    const reserved = recipeKingdomRequirements(recipe).flatMap((requirement) =>
      consumeRequirement(state, requirement, clampedQuantity),
    );

    const building = tradeskillBuildingIn(state, tradeskillId);
    state.tradeskills[tradeskillId] = {
      ...building,
      queue: applyQueueStack(building.queue, recipe, clampedQuantity, reserved),
    };

    return state;
  });

  analyticsSendDesignEvent(
    `Kingdom:Craft:Queue:${analyticsSafeSegment(recipe.name)}`,
  );
  return true;
}

function logCraftedEquipment(
  tradeskill: Tradeskill,
  outcome: LootDropOutcome,
): void {
  if (outcome.kind !== 'Kept' && outcome.kind !== 'AutoSold') return;

  const params = {
    tradeskill: contentNameById(tradeskill) ?? tradeskill,
    icon: ITEM_ICON_TOKEN,
    equipment: equipmentDropHtml(outcome.content),
  };
  const goldItem =
    outcome.kind === 'AutoSold'
      ? getEntry<ItemContent>(goldCoinId())
      : undefined;
  const message =
    outcome.kind === 'AutoSold' && goldItem
      ? t('craftingQueue.craftedEquipmentAutoSold', {
          ...params,
          goldEarned: itemDropHtml(goldItem, outcome.goldEarned),
        })
      : t('craftingQueue.craftedEquipment', params);

  categoryMessageLog('Craft', tradeskill, message, {
    sprite: outcome.content.sprite,
    spritesheet: 'equipment',
  });
}

// An item result with a `chance` roll can whiff entirely, producing nothing
// - but the tradeskill still attempted the craft, so XP is granted either way.
function grantCraftResult(tradeskill: Tradeskill, recipe: RecipeContent): void {
  if (!recipeResultRollSucceeds(recipe)) {
    categoryMessageLog(
      'Craft',
      tradeskill,
      t('craftingQueue.failedToCraft', {
        tradeskill: contentNameById(tradeskill) ?? tradeskill,
        name: contentName(recipe),
      }),
    );
    return;
  }

  taskRecordCraft(recipe.id);
  updateGamestate((state) => {
    runStatsRecordCraft(state);
    return state;
  });

  if ('itemId' in recipe.result) {
    const { itemId } = recipe.result;
    const quantity = recipeResultQuantity(recipe);

    addMaterial(itemId, quantity);

    const item = getEntry<ItemContent>(itemId);
    if (item) {
      categoryMessageLog(
        'Craft',
        tradeskill,
        t('craftingQueue.crafted', {
          tradeskill: contentNameById(tradeskill) ?? tradeskill,
          icon: ITEM_ICON_TOKEN,
          quantity: itemDropHtml(item, quantity),
        }),
        { sprite: item.sprite, spritesheet: 'item' },
      );
    }
    return;
  }

  if ('equipmentId' in recipe.result) {
    logCraftedEquipment(
      tradeskill,
      armoryAddLootDrop(recipe.result.equipmentId, 'Crafting'),
    );
    return;
  }

  const { collectibleId } = recipe.result;
  collectiblesAdd(collectibleId, 1);

  const collectible = getEntry<CollectibleContent>(collectibleId);
  if (collectible) {
    categoryMessageLog(
      'Craft',
      tradeskill,
      t('craftingQueue.crafted2', {
        tradeskill: contentNameById(tradeskill) ?? tradeskill,
        icon: ITEM_ICON_TOKEN,
        collectible: collectibleDropHtml(collectible),
      }),
      { sprite: collectible.sprite, spritesheet: 'collectible' },
    );
  }
}

function resolveCraftUnit(tradeskill: Tradeskill, recipe: RecipeContent): void {
  grantCraftResult(tradeskill, recipe);
  analyticsSendDesignEvent(
    `Kingdom:Craft:Complete:${analyticsSafeSegment(recipe.name)}`,
  );
  tradeskillRollCraftXp(tradeskill, recipe);
}

function advanceQueueEntry(
  tradeskill: Tradeskill,
  recipe: RecipeContent,
  entryId: CraftQueueEntryId,
): void {
  const tradeskillId = tradeskillIdForName(tradeskill);
  if (!tradeskillId) return;

  updateGamestate((state) => {
    const building = tradeskillBuildingIn(state, tradeskillId);
    const index = building.queue.findIndex((queued) => queued.id === entryId);
    if (index === -1) return state;

    const completedEntry = building.queue[index];
    const quantityCompleted = completedEntry.quantityCompleted + 1;
    const { rest: reservedEquipment } = splitReservedEquipment(
      completedEntry.reservedEquipment,
      reservedEquipmentIdsFor(recipe, 1),
    );

    const queue =
      quantityCompleted >= completedEntry.quantityTotal
        ? building.queue.filter((queued) => queued.id !== entryId)
        : building.queue.map((queued, i) =>
            i === index
              ? {
                  ...queued,
                  quantityCompleted,
                  ticksIntoCraft: 0,
                  reservedEquipment,
                }
              : queued,
          );

    state.tradeskills[tradeskillId] = {
      ...building,
      queue,
    };
    return state;
  });
}

// An equipment-result craft that's ready to deliver holds instead, once the armory has no room left - the strict cap, same rule as a purchase, not the drop-overflow allowance. One the loot filter would sell never needs room.
// Note: gates on the recipe having an equipment result at all, not on whether this particular roll would hit - a chance-gated equipment recipe (none exist today) would hold even on ticks its own roll would have whiffed.
function craftResultBlockedByArmory(recipe: RecipeContent): boolean {
  return (
    'equipmentId' in recipe.result &&
    !equipmentAutoSells(recipe.result.equipmentId, 'Crafting') &&
    !armoryHasRoom(1)
  );
}

export function craftProcessTick(): void {
  ALL_TRADESKILLS.forEach((tradeskill) => {
    const entry = tradeskillBuilding(tradeskill).queue[0];
    if (!entry) return;

    const recipe = getEntry<RecipeContent>(entry.recipeId);
    if (!recipe) return;

    const tradeskillId = tradeskillIdForName(tradeskill);
    if (!tradeskillId) return;

    // Clamped, not just incremented - so a held craft reads exactly 0 ticks remaining instead of counting past it.
    const craftTime = recipeCraftTime(recipe);
    const ticksIntoCraft = Math.min(entry.ticksIntoCraft + 1, craftTime);

    if (ticksIntoCraft < craftTime || craftResultBlockedByArmory(recipe)) {
      updateGamestate((state) => {
        const building = tradeskillBuildingIn(state, tradeskillId);
        const index = building.queue.findIndex(
          (queued) => queued.id === entry.id,
        );
        if (index === -1) return state;

        state.tradeskills[tradeskillId] = {
          ...building,
          queue: building.queue.map((queued, i) =>
            i === index ? { ...queued, ticksIntoCraft } : queued,
          ),
        };
        return state;
      });
      return;
    }

    resolveCraftUnit(tradeskill, recipe);
    advanceQueueEntry(tradeskill, recipe, entry.id);
  });
}
