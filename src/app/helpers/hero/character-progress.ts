import { combatantDamageEventEmit } from '@helpers/combat/combat-damage-events';
import { miscellaneousMessageLog } from '@helpers/combat/combat-log';
import {
  CHARACTER_MAX_LEVEL,
  HEALING_MINIMUM_SECONDS,
  HEALING_SECONDS_PER_LEVEL,
} from '@helpers/config';
import { analyticsSendDesignEvent } from '@helpers/engine/analytics';
import { desktopNotify } from '@helpers/engine/desktop-notify';
import { heroLevelUpVfxEmit } from '@helpers/engine/hero-level-up-vfx';
import { playGameSFX } from '@helpers/engine/sfx';
import { characterStats, characterXpForLevel } from '@helpers/hero/party';
import { skillTreeEarnedSp } from '@helpers/hero/skill-tree';
import { t, tPlural } from '@helpers/i18n/i18n';
import { burdenedXpMultiplier } from '@helpers/item/curse';
import { globalEffectSumsState, updateGamestate } from '@helpers/state-game';
import { taskEventLevelReached } from '@helpers/task/task-events';
import type { Character, CharacterXpGain, Combatant } from '@interfaces';
import { clamp } from 'es-toolkit/compat';

// Bonus from the precomputed global effect sums cache - 1x with nothing active/owned.
function xpGainMultiplier(): number {
  return 1 + globalEffectSumsState().xpGainMultiplierBonus;
}

// What each hero actually receives, so anything reporting an XP gain should show this rather than the raw amount.
export function partyXpGainAmount(amount: number): number {
  return Math.round(amount * xpGainMultiplier());
}

export function partyHpFromCombat(
  party: Character[],
  heroes: Combatant[],
): Character[] {
  return party.map((character) => {
    const combatant = heroes.find((hero) => hero.id === character.id);
    if (!combatant) return character;

    return {
      ...character,
      hp: clamp(combatant.hp, 0, character.stats.Health),
      ep: clamp(combatant.ep, 0, character.stats.Energy),
    };
  });
}

export function syncPartyHpFromCombat(heroes: Combatant[]): void {
  updateGamestate((state) => {
    state.world.party = partyHpFromCombat(state.world.party, heroes);
    return state;
  });
}

export function healPartyToFull(): void {
  updateGamestate((state) => {
    state.world.party = state.world.party.map((character) => ({
      ...character,
      hp: character.stats.Health,
      ep: character.stats.Energy,
    }));

    return state;
  });
}

export function healingTicksForLevel(members: { level: number }[]): number {
  const highestLevel = Math.max(...members.map((member) => member.level), 1);
  return HEALING_MINIMUM_SECONDS + highestLevel * HEALING_SECONDS_PER_LEVEL;
}

function characterLeveledUp(character: Character, amount: number): Character {
  let level = character.level;
  let current = character.xp.current + amount;
  let maximum = character.xp.maximum;

  while (level < CHARACTER_MAX_LEVEL && current >= maximum) {
    current -= maximum;
    level += 1;
    maximum = characterXpForLevel(level);
  }

  if (level >= CHARACTER_MAX_LEVEL) {
    current = Math.min(current, maximum);
  }

  if (level === character.level) {
    return { ...character, xp: { current, maximum } };
  }

  return {
    ...character,
    level,
    xp: { current, maximum },
    stats: characterStats({ ...character, level }),
  };
}

function logCharacterProgress(beforeLevel: number, after: Character): void {
  if (after.level === beforeLevel) return;

  miscellaneousMessageLog(
    t('characterProgress.reachedLevel', {
      name: after.name,
      level: after.level,
    }),
  );

  const gainedSp =
    skillTreeEarnedSp(after.level) - skillTreeEarnedSp(beforeLevel);
  if (gainedSp <= 0) return;

  miscellaneousMessageLog(
    tPlural('skill.skillPointsGained', gainedSp, { hero: after.name }),
  );
}

function xpProgressForLevel(level: number, currentXp: number): Character['xp'] {
  const maximum = characterXpForLevel(level);
  return { current: Math.min(currentXp, maximum), maximum };
}

// Rescales xp.maximum to the current level's xp curve, clamping `current` down if needed. Never forces a level-up itself.
export function retrofitPartyXp(party: Character[]): Character[] {
  return party.map((character) => {
    const jobProgress = Object.fromEntries(
      Object.entries(character.jobProgress ?? {}).map(([jobId, progress]) => [
        jobId,
        progress
          ? {
              ...progress,
              xp: xpProgressForLevel(progress.level, progress.xp.current),
            }
          : progress,
      ]),
    ) as Character['jobProgress'];

    return {
      ...character,
      xp: xpProgressForLevel(character.level, character.xp.current),
      jobProgress,
    };
  });
}

function announceCharacterXpGain(
  beforeLevel: number,
  gained: number,
  after: Character,
): void {
  if (beforeLevel < CHARACTER_MAX_LEVEL) {
    combatantDamageEventEmit(after.id, gained, 'xp');
  }
  if (after.level > beforeLevel) {
    analyticsSendDesignEvent('Hero:LevelUp', after.level);
    heroLevelUpVfxEmit(after.id);
    playGameSFX('victory');
  }
  logCharacterProgress(beforeLevel, after);
}

// Per character so a weak hero isn't penalised by a stronger partymate; max-level heroes are omitted since they can't progress.
export function partyGainXp(
  xpAtLevel: (level: number) => number,
): CharacterXpGain[] {
  // Only the level is kept from the pre-update character - the character itself is a draft and is revoked after the callback.
  const progress: { beforeLevel: number; gained: number; after: Character }[] =
    [];

  updateGamestate((state) => {
    state.world.party.forEach((character, index) => {
      const gained = Math.floor(
        partyXpGainAmount(xpAtLevel(character.level)) *
          burdenedXpMultiplier(state.world.party, character),
      );
      if (gained <= 0) return;

      const updated = characterLeveledUp(character, gained);
      progress.push({ beforeLevel: character.level, gained, after: updated });
      state.world.party[index] = updated;
    });

    return state;
  });

  progress.forEach(({ beforeLevel, gained, after }) =>
    announceCharacterXpGain(beforeLevel, gained, after),
  );

  const leveledUp = progress.filter((p) => p.after.level > p.beforeLevel);
  if (leveledUp.length > 0) {
    void taskEventLevelReached(
      Math.max(...progress.map(({ after }) => after.level)),
    );
    desktopNotify({
      category: 'Progress',
      title: t('characterProgress.levelUp'),
      body: leveledUp
        .map(({ after }) =>
          t('characterProgress.reachedLevel2', {
            name: after.name,
            level: after.level,
          }),
        )
        .join(' '),
    });
  }

  return progress
    .filter(({ beforeLevel }) => beforeLevel < CHARACTER_MAX_LEVEL)
    .map(({ beforeLevel, gained, after }) => ({
      characterId: after.id,
      xp: gained,
      leveledUp: after.level > beforeLevel,
    }));
}
