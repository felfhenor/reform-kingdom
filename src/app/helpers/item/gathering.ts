import {
  categoryMessageLog,
  ITEM_ICON_TOKEN,
  itemDropHtml,
} from '@helpers/combat/combat-log';
import { getEntry } from '@helpers/content/content';
import { defaultGatheringState } from '@helpers/defaults';
import { gatherVfxEmit } from '@helpers/engine/gather-vfx';
import { partyGainXp } from '@helpers/hero/character-progress';
import { jobAbilityHighest } from '@helpers/hero/job-ability';
import { luckRollSucceeds } from '@helpers/hero/luck';
import { partyGatherYieldBonuses } from '@helpers/hero/party';
import { t } from '@helpers/i18n/i18n';
import { contentName, nodeNameText } from '@helpers/i18n/i18n-content';
import { addMaterial } from '@helpers/item/materials';
import { rngChoiceWeighted, rngSucceedsChance } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import {
  globalEffectSumsState,
  updateGamestate,
  worldGatheringState,
  worldPartyState,
} from '@helpers/state-game';
import { taskRecordGather } from '@helpers/task/task-progress';
import {
  gatheringEffectiveGatherTime,
  gatheringResultsAtLevel,
} from '@helpers/world-node/world-node-gathering';
import { worldNodeLevel } from '@helpers/world-node/world-node-level';
import {
  worldNodeByName,
  worldNodeGathering,
} from '@helpers/world-node/world-nodes';
import type {
  Character,
  GatheringContent,
  GatherResult,
  ItemContent,
  TradeskillId,
} from '@interfaces';
import { clamp, sumBy } from 'es-toolkit/compat';

export function partyMinLevel(): number {
  const party = worldPartyState();
  if (party.length === 0) return 1;

  return Math.min(...party.map((character) => character.level));
}

export function partyMaxLevel(party: Character[] = worldPartyState()): number {
  if (party.length === 0) return 1;

  return Math.max(...party.map((character) => character.level));
}

export function canEnterGatherNode(nodeName: string): boolean {
  const node = worldNodeByName(nodeName);
  if (!node) return true;

  const gathering = worldNodeGathering(node);
  if (!gathering) return true;

  return partyMinLevel() >= gathering.levelRange.min;
}

export function isGathering(): boolean {
  return worldGatheringState().status === 'Gathering';
}

export function currentGatheringContent(): GatheringContent | undefined {
  const gatheringId = worldGatheringState().gatheringId;
  if (!gatheringId) return undefined;

  return getEntry<GatheringContent>(gatheringId);
}

export function gatheringProgressFraction(): number {
  const gathering = worldGatheringState();
  if (gathering.status !== 'Gathering') return 0;

  const content = currentGatheringContent();
  if (!content || !gathering.nodeName) return 0;

  const gatherTime = gatheringEffectiveGatherTime(
    content,
    worldNodeLevel(gathering.nodeName),
  );
  return clamp(gathering.ticksIntoGather / gatherTime, 0, 1);
}

export function gatheringRollResult(
  gathering: GatheringContent,
  level: number,
): GatherResult | undefined {
  return rngChoiceWeighted(
    gatheringResultsAtLevel(gathering, level),
    (result) => result.chance,
    rngRun('gathering'),
  );
}

export function gatheringStart(nodeName: string): boolean {
  const node = worldNodeByName(nodeName);
  if (!node) return false;

  const gathering = worldNodeGathering(node);
  if (!gathering) return false;

  if (partyMinLevel() < gathering.levelRange.min) return false;

  updateGamestate((state) => {
    state.world.gathering = {
      status: 'Gathering',
      nodeName,
      gatheringId: gathering.id,
      ticksIntoGather: 0,
    };
    return state;
  });

  categoryMessageLog(
    'Gather',
    nodeName,
    t('gathering.thePartyBeginsGathering', {
      nodeName: nodeNameText(nodeName),
    }),
  );

  return true;
}

export function gatheringStop(): void {
  updateGamestate((state) => {
    state.world.gathering = defaultGatheringState();
    return state;
  });
}

function grantGatherXpIfInRange(content: GatheringContent): void {
  if (content.xpGainedIfInLevelRange <= 0) return;

  const { min, max } = content.levelRange;
  partyGainXp((level) =>
    level >= min && level <= max ? content.xpGainedIfInLevelRange : 0,
  );
}

// Tradeskills come from the rolled GatherResult, not the node, so a Tailoring bonus can't boost a Woodworking-only roll at a mixed node.
function partyGatherYieldBonus(tradeskillIds: TradeskillId[]): number {
  return sumBy(
    partyGatherYieldBonuses().filter((bonus) =>
      tradeskillIds.includes(bonus.tradeskillId),
    ),
    (bonus) => bonus.value,
  );
}

// Shrine buff strength can scale the counts into fractions, so the remainder is rolled as a chance of one more.
export function gatheringBonusItems(): number {
  const sums = globalEffectSumsState();
  const rolled = rngSucceedsChance(
    sums.gatheringItemDropRateBoost,
    rngRun('gathering'),
  )
    ? sums.gatheringItemDropAmountBoost
    : 0;
  const total = sums.gatheringItemFlatBoost + rolled;
  const whole = Math.floor(total);
  const remainder = total - whole;
  return remainder > 0 &&
    rngSucceedsChance(remainder * 100, rngRun('gathering'))
    ? whole + 1
    : whole;
}

function grantGatherItems(
  result: GatherResult,
  nodeName: string,
  yieldMultiplier: number,
): void {
  const yieldBonus = partyGatherYieldBonus(result.tradeskillIds);
  const bonusItems = gatheringBonusItems();

  const grants = result.items
    .filter(({ quantity }) => quantity > 0)
    .map(({ itemId, quantity }, index) => {
      // Bonus is flat per gather cycle, not per item line - only the first line gets it.
      const grantedQuantity =
        quantity * yieldMultiplier +
        (index === 0 ? yieldBonus + bonusItems : 0);
      addMaterial(itemId, grantedQuantity);
      taskRecordGather(nodeName, itemId, grantedQuantity);

      const item = getEntry<ItemContent>(itemId);
      if (!item) return undefined;

      gatherVfxEmit({
        nodeName,
        name: contentName(item),
        sprite: item.sprite,
        spritesheet: 'item',
        quantity: grantedQuantity,
      });

      return { description: itemDropHtml(item, grantedQuantity), item };
    })
    .filter((grant): grant is NonNullable<typeof grant> => !!grant);

  if (grants.length === 0) return;

  const descriptions = grants.map(
    ({ description }) => `${ITEM_ICON_TOKEN}${description}`,
  );

  categoryMessageLog(
    'Gather',
    nodeName,
    t('gathering.thePartyFound', { descriptions: descriptions.join(', ') }),
    grants.map(({ item }) => ({ sprite: item.sprite, spritesheet: 'item' })),
  );
}

// Only GatherYieldLuck can double a haul - one roll, at the best Luck x value in the party.
export function gatherLuckyHauler(): Character | undefined {
  const lucky = jobAbilityHighest('GatherYieldLuck');
  return lucky && luckRollSucceeds(lucky.amount, rngRun('gathering'))
    ? lucky.character
    : undefined;
}

export function gatherLuckyHaulMessage(character: Character): string {
  return t('gathering.sLuckDoubledThe', { name: character.name });
}

function resolveGatherCycle(content: GatheringContent, nodeName: string): void {
  grantGatherXpIfInRange(content);

  const result = gatheringRollResult(content, worldNodeLevel(nodeName));
  if (result) {
    const lucky = gatherLuckyHauler();
    grantGatherItems(result, nodeName, lucky ? 2 : 1);

    if (lucky) {
      categoryMessageLog('Gather', nodeName, gatherLuckyHaulMessage(lucky));
    }
  }

  updateGamestate((state) => {
    state.world.gathering.ticksIntoGather = 0;
    return state;
  });
}

export function gatheringProcessTick(): void {
  const gathering = worldGatheringState();
  if (gathering.status !== 'Gathering' || !gathering.nodeName) return;

  const content = currentGatheringContent();
  if (!content) return;

  const ticksIntoGather = gathering.ticksIntoGather + 1;
  const gatherTime = gatheringEffectiveGatherTime(
    content,
    worldNodeLevel(gathering.nodeName),
  );

  if (ticksIntoGather < gatherTime) {
    updateGamestate((state) => {
      state.world.gathering.ticksIntoGather = ticksIntoGather;
      return state;
    });
    return;
  }

  resolveGatherCycle(content, gathering.nodeName);
}
