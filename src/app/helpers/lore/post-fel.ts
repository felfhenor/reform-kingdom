import { getEntry } from '@helpers/content/content';
import { finalCollectibleId } from '@helpers/item/collectibles';
import { isFelDefeated } from '@helpers/lore/outro';
import type {
  CollectibleContent,
  EncounterRandomContent,
  EncounterRandomPoolMonster,
  GameState,
  HasPostFel,
  MonsterContent,
  MonsterId,
  WorldNodeHideable,
} from '@interfaces';

export function isContentRevealed(
  entry: HasPostFel,
  state?: GameState,
): boolean {
  return !entry.postFel || isFelDefeated(state?.collectibles);
}

export function isMonsterRevealed(monsterId: MonsterId): boolean {
  const monster = getEntry<MonsterContent>(monsterId);
  return !monster || isContentRevealed(monster);
}

// Gated on Fel's own reward, or on a collectible only found after him.
export function isPostFelNodeContent(content: WorldNodeHideable): boolean {
  const finalId = finalCollectibleId();
  return (content.invisibleUntilCollectibleIdsFound ?? []).some(
    (collectibleId) =>
      collectibleId === finalId ||
      !!getEntry<CollectibleContent>(collectibleId)?.postFel,
  );
}

// Post-Fel nodes keep their whole pool, so their fights never roll from an empty one.
export function revealedCreaturePool(
  content: EncounterRandomContent,
): EncounterRandomPoolMonster[] {
  if (isPostFelNodeContent(content)) return content.creaturePool;
  return content.creaturePool.filter((entry) =>
    isMonsterRevealed(entry.monsterId),
  );
}
