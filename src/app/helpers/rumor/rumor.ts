import { getEntriesByType, getEntry } from '@helpers/content/content';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import { isCollectibleDiscovered } from '@helpers/item/collectibles';
import { regionForMap } from '@helpers/lore/region-intro';
import { rngChoice } from '@helpers/rng';
import { rngRun } from '@helpers/rng-run';
import { worldPartyState } from '@helpers/state-game';
import { characterAllTeachingIds } from '@helpers/trainer/trainer-teaching';
import { isWorldMapVisited } from '@helpers/world-node/world-map-discovery';
import { isWorldNodeDiscovered } from '@helpers/world-node/world-node-discovery';
import {
  isWorldNodeNameRemoved,
  isWorldNodeTypeRemoved,
  isWorldNodeVisible,
  worldNodeByName,
} from '@helpers/world-node/world-nodes';
import type {
  CaravanTraderContent,
  ItemContent,
  RumorContent,
  RumorId,
  RumorSubject,
} from '@interfaces';

const RUMOR_ITEM_NAME = 'Rumor';

export function rumorSprite(): string | undefined {
  return getEntry<ItemContent>(RUMOR_ITEM_NAME)?.sprite;
}

// Visible covers both ways a node stays secret: hidden until clicked, or gated behind collectibles.
export function isRumorSubjectFound(subject: RumorSubject): boolean {
  switch (subject.kind) {
    case 'Node': {
      // A node removed this run can't be found, so its rumor is spent like a missing one.
      const entry = worldNodeByName(subject.nodeName);
      return entry
        ? isWorldNodeVisible(entry) ||
            isWorldNodeTypeRemoved(entry.nodeData.type)
        : false;
    }
    case 'Collectible':
      return isCollectibleDiscovered(subject.collectibleId);
    case 'TrainerTeaching':
      return worldPartyState().some((character) =>
        characterAllTeachingIds(character).includes(subject.trainerTeachingId),
      );
  }
}

export function isRumorHearable(rumor: RumorContent): boolean {
  if (isRumorSubjectFound(rumor.subject)) return false;
  return (
    rumor.requireMapVisit === '' || isWorldMapVisited(rumor.requireMapVisit)
  );
}

export function rumorsHearable(): RumorContent[] {
  return getEntriesByType<RumorContent>('rumor').filter(isRumorHearable);
}

export function rumorPickHearable(): RumorContent | undefined {
  const rumors = rumorsHearable();
  return rumors.length === 0 ? undefined : rngChoice(rumors, rngRun('rumor'));
}

export function rumorNodeName(rumor: RumorContent): string | undefined {
  return rumor.subject.kind === 'Node' ? rumor.subject.nodeName : undefined;
}

// Only a Node rumor can be sold as a reveal; anything else has no node to mark.
export function rumorRevealNodeName(rumorId: RumorId): string | undefined {
  const rumor = getEntry<RumorContent>(rumorId);
  return rumor ? rumorNodeName(rumor) : undefined;
}

export function rumorTraders(rumorId: RumorId): CaravanTraderContent[] {
  return getEntriesByType<CaravanTraderContent>('caravantrader').filter(
    (trader) => trader.trades.some((trade) => trade.rumorId === rumorId),
  );
}

// A rumor about a node removed this run isn't on offer.
export function rumorsSold(): RumorContent[] {
  return getEntriesByType<RumorContent>('rumor').filter((rumor) => {
    const nodeName = rumorNodeName(rumor);
    return (
      !!nodeName &&
      !isWorldNodeNameRemoved(nodeName) &&
      rumorTraders(rumor.id).length > 0
    );
  });
}

// Inferred from the reveal ledger, so a node found by clicking first also counts.
export function isRumorBought(rumor: RumorContent): boolean {
  const nodeName = rumorNodeName(rumor);
  return !!nodeName && isWorldNodeDiscovered(nodeName);
}

// A missing rumor counts as revealed so a stale trade can never be bought.
export function isRumorRevealed(rumorId: RumorId): boolean {
  const rumor = getEntry<RumorContent>(rumorId);
  return rumor ? isRumorSubjectFound(rumor.subject) : true;
}

// Sold rumors only say where to look; the hint itself is saved for the Founder's whispers.
export function rumorTeaser(rumor: RumorContent): string {
  const region = regionForMap(rumor.requireMapVisit);
  return region
    ? t('rumor.wordOfSomethingHidden', { name: contentName(region) })
    : t('rumor.wordOfSomethingHiddenNowhere');
}
