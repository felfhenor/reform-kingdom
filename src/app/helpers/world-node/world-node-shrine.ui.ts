import { achievementsMoment } from '@helpers/achievement/achievement-moment';
import { miscellaneousMessageLog } from '@helpers/combat/combat-log';
import { ONE_YEAR_TICKS, SHRINE_PRAYER_COOLDOWN_TICKS } from '@helpers/config';
import { getEntry } from '@helpers/content/content';
import {
  analyticsSafeSegment,
  analyticsSendDesignEvent,
} from '@helpers/engine/analytics';
import { timerTicksElapsed } from '@helpers/engine/timer';
import { applyGlobalEffectAdd } from '@helpers/hero/global-effect-state';
import { jobAbilityValue } from '@helpers/hero/job-ability';
import { jobAbilityShrineBoostStrength } from '@helpers/hero/job-ability-edict';
import { t } from '@helpers/i18n/i18n';
import { contentName, contentText } from '@helpers/i18n/i18n-content';
import { rumorWhisper } from '@helpers/rumor/rumor-whisper';
import { globalEffectSumsState, updateGamestate } from '@helpers/state-game';
import { isPartyAtNode } from '@helpers/world';
import {
  shrineMemoriamIsWorn,
  shrinePrayerCooldownRemaining,
  worldNodeShrineCurrentTier,
  worldNodeShrineLevel,
} from '@helpers/world-node/world-node-shrine';
import {
  worldNodeByName,
  worldNodeShrine,
} from '@helpers/world-node/world-nodes';
import type {
  GlobalEffectContent,
  GlobalEffectId,
  ShrineContent,
  ShrineLevel,
} from '@interfaces';

export function shrinePrayBlockedReason(nodeName: string): string | undefined {
  if (!isPartyAtNode(nodeName)) return t('travel.notHere');
  return shrinePrayerCooldownRemaining() > 0
    ? t('worldNodeShrine.prayedRecently')
    : undefined;
}

// Every isShrineBuff effect is removed first (not just this shrine's), so re-praying refreshes rather than duplicates.
// Awaited and re-checked in the update so a double-click inside the deferral can't pray twice.
export async function shrinePray(nodeName: string): Promise<boolean> {
  const node = worldNodeByName(nodeName);
  const shrine = node ? worldNodeShrine(node) : undefined;
  if (!shrine || shrinePrayBlockedReason(nodeName)) return false;

  const tier = worldNodeShrineCurrentTier(shrine, nodeName);
  if (!tier) return false;

  const currentTick = timerTicksElapsed();
  const sums = globalEffectSumsState();
  const permanent = sums.shrineBuffsPermanent;
  // Fixed at prayer time - a later party change doesn't stretch or shrink it.
  const duration = permanent
    ? ONE_YEAR_TICKS
    : Math.round(
        tier.globalEffectDuration *
          (1 +
            jobAbilityValue('ShrineDurationBoost') +
            sums.shrineBuffDurationBonus),
      );

  let prayed = false;
  await updateGamestate((state) => {
    if (shrinePrayerCooldownRemaining() > 0) return state;

    const cooldownId = getEntry<GlobalEffectContent>('Trepidation')?.id;
    state.globalEffects = state.globalEffects.filter(
      (effect) => !effect.isShrineBuff && effect.id !== cooldownId,
    );
    // Purely informational - the cooldown itself is enforced via prayerLastTick.
    applyGlobalEffectAdd(
      state,
      'Trepidation' as GlobalEffectId,
      SHRINE_PRAYER_COOLDOWN_TICKS,
      currentTick,
    );
    applyGlobalEffectAdd(
      state,
      tier.globalEffectId,
      duration,
      currentTick,
      permanent,
      shrineBuffStrength(),
    );
    state.world.prayerLastTick = currentTick;
    prayed = true;
    return state;
  });

  if (prayed) shrinePrayAnnounce(shrine, tier);
  return prayed;
}

function shrinePrayAnnounce(shrine: ShrineContent, tier: ShrineLevel): void {
  const content = getEntry<GlobalEffectContent>(tier.globalEffectId);
  if (content) {
    miscellaneousMessageLog(
      t('worldNodeShrine.thePartyHasPrayed', {
        name: contentName(shrine),
        name2: contentName(content),
      }),
    );
  }

  if (shrine.founderWhispers) rumorWhisper();
  if (shrineMemoriamIsWorn(shrine)) achievementsMoment('ShrineMemoriamPrayer');

  analyticsSendDesignEvent(
    `World:Shrine:Pray:${analyticsSafeSegment(shrine.name)}`,
  );
}

export function shrineBuffStrength(): number {
  return (
    1 +
    globalEffectSumsState().shrineBuffStrengthBonus +
    jobAbilityShrineBoostStrength()
  );
}

export function worldNodeShrineLegendName(shrine: ShrineContent): string {
  return contentText(shrine, 'legendName');
}

export function worldNodeShrineLegendVerses(
  shrine: ShrineContent,
  nodeName: string,
): string[] {
  return shrine.levels
    .slice(0, worldNodeShrineLevel(nodeName))
    .map((_, index) => contentText(shrine, `levels.${index}.legend`))
    .filter((verse) => verse.length > 0);
}

export function worldNodeShrineLegendVerseCount(shrine: ShrineContent): number {
  return shrine.levels.filter((level) => level.legend.length > 0).length;
}
