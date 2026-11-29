import { contentName } from '@helpers/i18n/i18n-content';
import { RAID_LOSS_CRAFT_DEBUFF_MULTIPLIER } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import { formatDuration } from '@helpers/engine/timer';
import { resolveRewardDisplay } from '@helpers/item/item-preview';
import { worldTownsState } from '@helpers/state-game';
import { townCraftTimeFor } from '@helpers/town/crafting/town-craft-time';
import { isTownCraftDebuffActive } from '@helpers/town/raid/town-raid-state';
import type {
  RecipeContent,
  TownContent,
  TownCraftQueueRow,
  TownId,
  TownTradeskillLevelRow,
  TradeskillContent,
} from '@interfaces';
import { ALL_TRADESKILLS } from '@interfaces';

export function townTradeskillLevelRows(
  townId: TownId,
): TownTradeskillLevelRow[] {
  const town = getEntry<TownContent>(townId);
  if (!town) return [];

  const state = worldTownsState()[townId];

  return ALL_TRADESKILLS.flatMap((tradeskillName) => {
    const content = getEntry<TradeskillContent>(tradeskillName);
    if (!content) return [];

    const building = state?.tradeskills[content.id];

    return [
      {
        tradeskillId: content.id,
        name: contentName(content),
        sprite: content.sprite,
        level: building?.level ?? 1,
        isSpecialty: content.id === town.crafting.specialtyTradeskillId,
      },
    ];
  });
}

export function townCraftQueueRows(townId: TownId): TownCraftQueueRow[] {
  const town = getEntry<TownContent>(townId);
  const state = worldTownsState()[townId];
  if (!town || !state) return [];

  return state.craftQueue.flatMap((entry) => {
    const recipe = getEntry<RecipeContent>(entry.recipeId);
    const tradeskill = getEntry<TradeskillContent>(entry.tradeskillId);
    if (!recipe || !tradeskill) return [];

    const level = state.tradeskills[entry.tradeskillId]?.level ?? 1;
    const debuffMultiplier = isTownCraftDebuffActive(state)
      ? RAID_LOSS_CRAFT_DEBUFF_MULTIPLIER
      : 1;
    const craftTime = townCraftTimeFor(recipe, town, level, debuffMultiplier);

    return [
      {
        id: entry.id,
        tradeskillName: contentName(tradeskill),
        recipe,
        resultDisplay: resolveRewardDisplay({ recipeId: recipe.id }),
        remaining: formatDuration(craftTime - entry.ticksIntoCraft),
      },
    ];
  });
}
