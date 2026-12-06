import { getEntriesByType } from '@helpers/content/content';
import { nodeContentEntries } from '@helpers/debug/analysis-nodebackgrounds';
import type {
  AnalysisCheck,
  AnalysisRunResult,
  HappeningContent,
  HasSprite,
  IsContentItem,
  WorldNodeAnimatable,
} from '@interfaces';

// The atlas only packs sprites its own entries start on, so a borrowed sprite needs an owner.
function hasSpriteOwner(entry: WorldNodeAnimatable): boolean {
  return getEntriesByType<HasSprite>(entry.spritesheet ?? 'monster').some(
    (owner) => owner.sprite === entry.sprite,
  );
}

function checkNodeSprite(
  entry: IsContentItem & WorldNodeAnimatable,
): AnalysisCheck | undefined {
  if (!entry.sprite) return undefined;

  const id = `nodesprites:${entry.id}`;
  if (!hasSpriteOwner(entry)) {
    return {
      id,
      label: entry.name,
      status: 'fail',
      message: `${entry.name} uses sprite "${entry.sprite}", which no ${entry.spritesheet} entry starts on, so it is not in the atlas.`,
    };
  }

  return (entry.frames ?? 0) > 0
    ? {
        id,
        label: entry.name,
        status: 'warning',
        message: `${entry.name} sets frames, which does nothing once a sprite replaces its tile.`,
      }
    : { id, label: entry.name, status: 'pass', message: `${entry.name} ok.` };
}

export function runNodeSpritesAnalysis(): AnalysisRunResult {
  const checks = [
    ...nodeContentEntries(),
    ...getEntriesByType<HappeningContent>('happening'),
  ].flatMap((entry) => checkNodeSprite(entry) ?? []);
  const problems = checks.filter((c) => c.status !== 'pass').length;

  return {
    checks,
    summary:
      problems === 0
        ? `Every borrowed node sprite (${checks.length}) is in its atlas.`
        : `${problems} borrowed node sprite problem(s) found.`,
  };
}
