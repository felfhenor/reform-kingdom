import { getEntriesByType } from '@helpers/content/content';
import type {
  AnalysisCheck,
  AnalysisRunResult,
  CaravanContent,
  CollectibleGateContent,
  EncounterContent,
  EncounterRandomContent,
  ExchangeNodeContent,
  GatheringContent,
  HasNodeBackground,
  IsContentItem,
  NodeOverrideContent,
  OutpostContent,
  ShrineContent,
  TownContent,
  TrainerContent,
  WorldNodeDisplayContent,
} from '@interfaces';
import { NODE_BACKGROUNDS } from '@interfaces';

function checkNodeBackground(
  entry: IsContentItem & HasNodeBackground,
): AnalysisCheck {
  const valid = (NODE_BACKGROUNDS as readonly string[]).includes(
    entry.background,
  );
  return {
    id: `nodebackgrounds:${entry.id}`,
    label: entry.name,
    status: valid ? 'pass' : 'fail',
    message: valid
      ? `${entry.name} uses ${entry.background}.`
      : `${entry.name} has no valid background (got "${entry.background}").`,
  };
}

export function nodeContentEntries(): (IsContentItem &
  WorldNodeDisplayContent)[] {
  return [
    ...getEntriesByType<EncounterContent>('encounter'),
    ...getEntriesByType<EncounterRandomContent>('encounterrandom'),
    ...getEntriesByType<TownContent>('town'),
    ...getEntriesByType<GatheringContent>('gathering'),
    ...getEntriesByType<ExchangeNodeContent>('exchangenode'),
    ...getEntriesByType<CaravanContent>('caravan'),
    ...getEntriesByType<ShrineContent>('shrine'),
    ...getEntriesByType<OutpostContent>('outpost'),
    ...getEntriesByType<TrainerContent>('trainer'),
    ...getEntriesByType<CollectibleGateContent>('collectiblegate'),
    ...getEntriesByType<NodeOverrideContent>('nodeoverride'),
  ];
}

export function runNodeBackgroundsAnalysis(): AnalysisRunResult {
  const entries = nodeContentEntries();
  const checks = entries.map(checkNodeBackground);
  const failures = checks.filter((c) => c.status !== 'pass').length;

  return {
    checks,
    summary:
      failures === 0
        ? `Every background location (${entries.length}) has a node background.`
        : `${failures} background location(s) missing a node background.`,
  };
}
