import { caravanBrandName } from '@helpers/caravan/caravan';
import { combatAutomationLockedReason } from '@helpers/combat/combat-manual.ui';
import { teleportIsDemoLocked } from '@helpers/demo/demo';
import {
  exploreDifficultyTier,
  gatherDifficultyTier,
} from '@helpers/engine/difficulty-tier';
import { rangeLabel } from '@helpers/engine/leveled-range';
import { formatDuration, timerTicksElapsed } from '@helpers/engine/timer';
import { happeningTicksLeft } from '@helpers/happening/happening-content';
import { happeningAtSlot } from '@helpers/happening/happening-slot';
import { t } from '@helpers/i18n/i18n';
import { nodeNameText } from '@helpers/i18n/i18n-content';
import { partyMinLevel } from '@helpers/item/gathering';
import { happeningsState } from '@helpers/state-game';
import { worldNodeCaravanTimerText } from '@helpers/world-node/world-node-caravan';
import { worldNodeCaravanVisitedTraderName } from '@helpers/world-node/world-node-caravan.ui';
import { worldNodeDevelopmentIsMaxLevel } from '@helpers/world-node/world-node-development';
import {
  worldNodeDevelopable,
  worldNodeDevelopmentLevel,
  worldNodeDevelopmentTimerText,
} from '@helpers/world-node/world-node-development-state';
import { worldNodeExploreRandomTimerText } from '@helpers/world-node/world-node-encounter';
import { worldNodeExploreRandomIsCompleted } from '@helpers/world-node/world-node-encounter.ui';
import { worldNodeGateProgress } from '@helpers/world-node/world-node-gate';
import { worldNodeCompletionRewardProgress } from '@helpers/world-node/world-node-rewards';
import {
  worldNodeInteractionKind,
  worldNodeLevelRange,
} from '@helpers/world-node/world-node-status';
import {
  worldNodeEncounter,
  worldNodeEncounterRandom,
  worldNodeGathering,
} from '@helpers/world-node/world-nodes';
import type {
  DifficultyTier,
  ExploreNodeFarmOption,
  WorldNodeEntry,
  WorldNodeLabelInfo,
  WorldNodeObtainedProgress,
  WorldNodeStatusInfo,
} from '@interfaces';

// `(obtained/total)` suffix for the map label, hidden once complete (or if there's nothing to count).
function nodeProgressSuffix({
  obtained,
  total,
}: WorldNodeObtainedProgress): string {
  return total > 0 && obtained < total ? ` (${obtained}/${total})` : '';
}

// Towns and caravans are excluded: their levels describe guardians/trader staffing, not a challenge to the party.
export function worldNodeDifficultyTier(
  entry: WorldNodeEntry,
): DifficultyTier | undefined {
  const gatherRange = worldNodeGathering(entry)?.levelRange;
  if (gatherRange) return gatherDifficultyTier(gatherRange, partyMinLevel());

  const encounter = worldNodeEncounter(entry);
  if (encounter?.alwaysGivesFullXp) return 'Hard';

  const exploreRange =
    encounter?.levelRange ?? worldNodeEncounterRandom(entry)?.levelRange;
  return exploreRange
    ? exploreDifficultyTier(exploreRange, partyMinLevel())
    : undefined;
}

// Ignores hidden/discovered state - pixi-map-render.ts creates every label up front and toggles
// visibility separately via `isWorldNodeVisible`, so discovery changes don't need a full re-render.
function happeningTimerText(slotName: string): string | undefined {
  const active = happeningsState().active[slotName];
  const happening = happeningAtSlot(slotName);
  const ticksLeft =
    active && happening
      ? happeningTicksLeft(happening, active, timerTicksElapsed())
      : undefined;
  return ticksLeft === undefined ? undefined : formatDuration(ticksLeft);
}

export function worldNodeLabelInfo(
  entry: WorldNodeEntry,
): WorldNodeLabelInfo | undefined {
  const kind = worldNodeInteractionKind(entry);
  if (!kind) return undefined;

  const levelRange = worldNodeLevelRange(entry);
  // Caravan names are authored as "<Brand> - <Branch>"; the branch is just the map, so drop it here.
  const suffixLevel = worldNodeDevelopmentLevel(entry.nodeName);
  const nodeName = nodeNameText(entry.nodeName);
  const nodeNameLine =
    (suffixLevel > 0 ? `${nodeName} +${suffixLevel}` : nodeName) +
    nodeProgressSuffix(
      kind === 'Gate'
        ? worldNodeGateProgress(entry)
        : worldNodeCompletionRewardProgress(entry),
    );
  const lines =
    kind === 'Trade' ? [caravanBrandName(entry.nodeName)] : [nodeNameLine];
  // Caravan level range shows in the node panel instead; the floating label stays name + timer only.
  if (levelRange && kind !== 'Trade') {
    lines.push(t('panelMapNode.lv', { levelLabel: rangeLabel(levelRange) }));
  }

  if (teleportIsDemoLocked(entry)) lines.push(t('worldNodeStatus.fullGame'));

  const developTimerText = worldNodeDevelopmentTimerText(entry.nodeName);
  if (developTimerText) lines.unshift(developTimerText);

  if (kind === 'ExploreRandom') {
    const timerText = worldNodeExploreRandomTimerText(entry);
    if (timerText) lines.unshift(timerText);
  }

  const happeningTimer = happeningTimerText(entry.nodeName);
  if (happeningTimer) lines.unshift(happeningTimer);

  if (kind === 'Trade') {
    const timerText = worldNodeCaravanTimerText(entry);
    if (timerText) lines.unshift(timerText);

    const traderName = worldNodeCaravanVisitedTraderName(entry);
    if (traderName) lines.push(traderName);
  }

  return {
    kind,
    text: lines.join('\n'),
    difficulty: worldNodeDifficultyTier(entry),
  };
}

export function worldNodeFarmOption(
  entry: WorldNodeEntry,
): ExploreNodeFarmOption {
  const levelRange = worldNodeLevelRange(entry);
  const lockedReason = combatAutomationLockedReason(entry.mapName);
  return {
    nodeName: entry.nodeName,
    levelLabel: levelRange ? rangeLabel(levelRange) : '?',
    difficulty: worldNodeDifficultyTier(entry),
    entry,
    disabled: !!lockedReason,
    lockedReason,
  };
}

// ExploreRandomNodes badge their per-cycle state; developable nodes badge only once maxed out.
export function worldNodeStatusInfo(
  entry: WorldNodeEntry,
): WorldNodeStatusInfo | undefined {
  if (worldNodeInteractionKind(entry) === 'ExploreRandom') {
    return {
      badge: worldNodeExploreRandomIsCompleted(entry) ? 'Beaten' : 'NotBeaten',
    };
  }

  const content = worldNodeDevelopable(entry.nodeName);
  if (!content) return undefined;

  const level = worldNodeDevelopmentLevel(entry.nodeName);
  return {
    badge: worldNodeDevelopmentIsMaxLevel(content, level)
      ? 'Developed'
      : undefined,
  };
}
