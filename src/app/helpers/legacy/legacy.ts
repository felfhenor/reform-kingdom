import { signal } from '@angular/core';
import { error } from '@felfhenor/core';
import {
  edictsActive,
  edictScoreMultiplier,
  edictsFragmentTotal,
} from '@helpers/edict/edict';
import { legacyRunHero } from '@helpers/legacy/legacy-hero';
import { regionForMap } from '@helpers/lore/region-intro';
import { modsAffectGameplay } from '@helpers/mod/mod-registry';
import { remembranceCategories } from '@helpers/remembrance/remembrance';
import { savefileDiskLegacyWrite } from '@helpers/savefile/savefile-disk';
import {
  bestiaryState,
  clockState,
  discoveredMapsState,
  gamestate,
  globalEffectSumsState,
  metaState,
  runStatsState,
  worldPartyState,
  worldTownsState,
} from '@helpers/state-game';
import type {
  AchievementUnlock,
  AchievementUnlocks,
  EdictId,
  GameId,
  LegacyState,
  RunOutcome,
  RunRecord,
  RunRecordHero,
  RunRecordStats,
  RunStatsTotals,
} from '@interfaces';
import { isPlainObject, omit } from 'es-toolkit';
import { sumBy, uniq } from 'es-toolkit/compat';

export const LEGACY_STORAGE_KEY = 'legacy';
export const LEGACY_VERSION = 1;

let legacyWritesBlocked = false;

export function defaultLegacy(): LegacyState {
  return { version: LEGACY_VERSION, runs: [], achievements: {} };
}

// The optional per-hero fields are checked too, since the summary page reads into them.
function legacyHeroIsValid(hero: RunRecordHero | null): boolean {
  const skillUses = hero?.stats?.skillUses;
  return (
    !!hero &&
    (hero.stats === undefined ||
      (typeof skillUses === 'object' && skillUses !== null)) &&
    (hero.snapshot === undefined || Array.isArray(hero.snapshot.jobsUsed))
  );
}

function legacySealsAreValid(seals: unknown): boolean {
  return (
    seals === undefined ||
    (isPlainObject(seals) &&
      Object.values(seals).every((tick) => typeof tick === 'number'))
  );
}

function legacyFelPartyIsValid(party: unknown): boolean {
  return (
    party === undefined ||
    (Array.isArray(party) && party.every(legacyHeroIsValid))
  );
}

export function legacyRunsClearedEdictIds(runs: RunRecord[]): EdictId[] {
  return uniq(
    runs
      .filter((run) => run.outcome === 'Completed')
      .flatMap((run) => run.edicts),
  );
}

function legacyRunIsValid(run: RunRecord | null): boolean {
  return (
    typeof run?.id === 'string' &&
    !!run.outcome &&
    Array.isArray(run.party) &&
    run.party.every(legacyHeroIsValid) &&
    Array.isArray(run.edicts) &&
    typeof run.fragments === 'number' &&
    typeof run.multiplier === 'number' &&
    Array.isArray(run.stats?.completion) &&
    run.stats.completion.every(
      (category) =>
        typeof category?.current === 'number' &&
        typeof category.max === 'number',
    ) &&
    legacySealsAreValid(run.stats.run?.seals) &&
    legacyFelPartyIsValid(run.stats.run?.felParty) &&
    (run.mods === undefined || Array.isArray(run.mods)) &&
    (run.seed === undefined || typeof run.seed === 'string')
  );
}

export function legacyIsValid(value: unknown): value is LegacyState {
  const state = value as LegacyState | null;
  return (
    typeof state?.version === 'number' &&
    Array.isArray(state.runs) &&
    state.runs.every(legacyRunIsValid)
  );
}

function legacyAchievementUnlockIsValid(unlock: unknown): boolean {
  const entry = unlock as AchievementUnlock | null;
  return (
    isPlainObject(entry) &&
    typeof entry?.unlockedAt === 'number' &&
    typeof entry.runId === 'string'
  );
}

// Checked apart from runs, so one bad entry is dropped instead of sending the whole Legacy to the corrupt copy.
export function legacyAchievementsSanitize(value: unknown): AchievementUnlocks {
  if (!isPlainObject(value)) return {};
  return Object.fromEntries(
    Object.entries(value as AchievementUnlocks).filter(([, unlock]) =>
      legacyAchievementUnlockIsValid(unlock),
    ),
  );
}

export function legacyWithAchievements(state: LegacyState): LegacyState {
  return {
    ...state,
    achievements: legacyAchievementsSanitize(state.achievements),
  };
}

function legacyParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

// A bad value is copied aside before Legacy starts fresh; if even that fails, writes stay blocked so it's never overwritten.
export function legacyLoad(): LegacyState {
  legacyWritesBlocked = false;
  const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
  if (raw === null) return defaultLegacy();

  const parsed = legacyParse(raw);
  if (legacyIsValid(parsed)) return legacyWithAchievements(parsed);

  try {
    localStorage.setItem(`${LEGACY_STORAGE_KEY}-corrupt-${Date.now()}`, raw);
    localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(defaultLegacy()));
  } catch {
    legacyWritesBlocked = true;
  }

  error('Legacy', 'Stored Legacy was unreadable; starting fresh.');
  return defaultLegacy();
}

export const legacy = signal<LegacyState>(legacyLoad());

export function legacyAddRun(state: LegacyState, run: RunRecord): LegacyState {
  const existing = state.runs.find((entry) => entry.id === run.id);
  if (existing?.outcome === 'Completed' && run.outcome !== 'Completed') {
    return state;
  }

  return {
    ...state,
    runs: [...state.runs.filter((entry) => entry.id !== run.id), run],
  };
}

// Throws if the write fails (blocked Legacy, quota, private mode); call right after legacyLoad, which sets the block.
export function legacySave(next: LegacyState): void {
  if (legacyWritesBlocked) throw new Error('Legacy writes are blocked.');

  localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(next));
  legacy.set(next);
  // The desktop copy is a fallback; localStorage stays the primary, so a failed disk write only logs.
  void savefileDiskLegacyWrite(next);
}

// Reloads first so a run another tab recorded since this one loaded isn't overwritten.
export function legacyRecordRun(run: RunRecord): void {
  legacySave(legacyAddRun(legacyLoad(), run));
}

export function legacyRunById(id: GameId): RunRecord | undefined {
  return legacy().runs.find((run) => run.id === id);
}

function legacyRunParty(): RunRecordHero[] {
  const { heroes } = runStatsState();
  return worldPartyState().map((hero) => legacyRunHero(hero, heroes[hero.id]));
}

function legacyRunEdicts(): Pick<
  RunRecord,
  'edicts' | 'fragments' | 'multiplier'
> {
  const edicts = edictsActive();
  const fragments = edictsFragmentTotal(edicts);
  return {
    edicts: edicts.map((edict) => edict.id),
    fragments,
    multiplier: edictScoreMultiplier(fragments),
  };
}

function legacyRunTotals(): RunStatsTotals {
  return omit(runStatsState(), ['heroes']);
}

function legacyRunStats(): RunRecordStats {
  const bestiary = Object.values(bestiaryState());
  return {
    kills: sumBy(bestiary, (entry) => entry.kills),
    monstersKilled: bestiary.filter((entry) => entry.kills > 0).length,
    mapsReached: Object.keys(discoveredMapsState()).filter(
      (mapName) => !regionForMap(mapName)?.postFel,
    ).length,
    townsVisited: Object.values(worldTownsState()).filter(
      (town) => town.firstVisitedAtTick !== undefined,
    ).length,
    completion: remembranceCategories(),
    run: legacyRunTotals(),
  };
}

export function legacyRunFromGame(
  outcome: RunOutcome,
  endedAt = Date.now(),
): RunRecord {
  return {
    id: gamestate().gameId,
    outcome,
    startedAt: metaState().createdAt,
    endedAt,
    ticks: clockState().numTicks,
    party: legacyRunParty(),
    ...legacyRunEdicts(),
    stats: legacyRunStats(),
    timed: globalEffectSumsState().showRunTimer,
    ...(metaState().seed ? { seed: metaState().seed } : {}),
    ...(modsAffectGameplay(metaState().mods)
      ? { mods: [...metaState().mods] }
      : {}),
  };
}
