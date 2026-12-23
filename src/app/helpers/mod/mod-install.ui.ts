import { isDemoBuild } from '@helpers/demo/demo';
import { analyticsSendDesignEvent } from '@helpers/engine/analytics';
import { t } from '@helpers/i18n/i18n';
import { languageChoice, languageReset } from '@helpers/i18n/i18n-language';
import { modsApplyDryRun } from '@helpers/mod/mod-apply';
import { modLoadFiles, modsRevokeUnused } from '@helpers/mod/mod-load.ui';
import {
  modIsLanguage,
  modRefOf,
  modsRunOutdated,
  modUsableBundle,
} from '@helpers/mod/mod-registry';
import { modsStorePut, modsStoreRemove } from '@helpers/mod/mod-store';
import { modZipFiles } from '@helpers/mod/mod-zip';
import {
  savefileLoadStatus,
  savefileReplace,
} from '@helpers/savefile/savefile-load';
import { gamestate } from '@helpers/state-game';
import { getOption, setOption } from '@helpers/state-options';
import type { ModBundle, ModInstalled, ModStoredMeta } from '@interfaces';
import { clamp } from 'es-toolkit/compat';

// Checked alongside the other New Games mods, since it may use their content or art.
function modImportApplyErrors(bundle: ModBundle): string[] {
  const others = getOption('modsEnabled')
    .filter((id) => id !== bundle.manifest.id)
    .flatMap((id) => modUsableBundle(id) ?? []);
  return modsApplyDryRun([...others, bundle])[bundle.manifest.id] ?? [];
}

// Validated before it's stored, so a broken zip never becomes an installed mod.
export async function modsImportZip(
  data: Blob,
  meta: ModStoredMeta = {},
): Promise<string[]> {
  const { modioId } = meta;
  try {
    const files = await modZipFiles(data);
    const parsed = await modLoadFiles('local', 'import', files, modioId);
    const isRefused =
      isDemoBuild() && !!parsed.manifest && parsed.manifest.kind !== 'i18n';
    const parseErrors = parsed.errors.map((error) => error());
    const errors =
      parsed.bundle && !isRefused
        ? [...parseErrors, ...modImportApplyErrors(parsed.bundle)]
        : parseErrors;
    modsRevokeUnused([parsed]);
    if (!parsed.manifest) return parseErrors;
    if (isRefused) return [t('mods.languageOnly')];
    if (errors.length > 0) return errors;

    const key = modioId === undefined ? parsed.manifest.id : `modio-${modioId}`;
    await modsStorePut({ ...meta, key }, data);
    analyticsSendDesignEvent('Mods:Import');
    return [];
  } catch (e) {
    return [t('mods.couldNotReadZip', { error: String(e) })];
  }
}

export async function modsRemoveStored(mod: ModInstalled): Promise<void> {
  await modsStoreRemove(mod.key);
  if (!mod.manifest) return;

  modsSetEnabled(mod.manifest.id, false);
  const choice = languageChoice();
  if (choice.source === 'mod' && choice.modId === mod.manifest.id) {
    languageReset();
  }
}

// An enabled id with no installed mod would otherwise block every new game with no row to untick.
export function modsPruneEnabled(installedIds: string[]): void {
  const enabled = getOption('modsEnabled');
  const kept = enabled.filter((id) => installedIds.includes(id));
  if (kept.length !== enabled.length) setOption('modsEnabled', kept);
}

export function modsSetEnabled(id: string, enabled: boolean): void {
  const others = getOption('modsEnabled').filter((other) => other !== id);
  const canEnable = enabled && !modIsLanguage(id);
  setOption('modsEnabled', canEnable ? [...others, id] : others);
}

export function modsReorderEnabled(fromIndex: number, toIndex: number): void {
  const list = [...getOption('modsEnabled')];
  const target = clamp(toIndex, 0, list.length - 1);
  if (fromIndex < 0 || fromIndex >= list.length || fromIndex === target) return;

  const [moved] = list.splice(fromIndex, 1);
  list.splice(target, 0, moved);
  setOption('modsEnabled', list);
}

// Mods only apply when a save loads, so a newer copy of a run's mod needs a save swap to show up.
export async function modsRefreshRun(force = false): Promise<string[]> {
  const meta = gamestate().meta;
  const isLive = savefileLoadStatus().state === 'ok' && meta.isSetup;
  const isOutdated = modsRunOutdated(meta.mods);
  const isStale = force ? meta.mods.length > 0 : isOutdated;
  if (!isLive || !isStale) return [];

  // A same-version reload would otherwise push a real backup out on every press.
  return savefileReplace(
    structuredClone(gamestate()),
    isOutdated ? 'mods' : undefined,
  );
}

// A full save swap, so the add gets the idle wait, a backup and a rollback.
export async function modsAddToRun(id: string): Promise<string[]> {
  const bundle = modUsableBundle(id);
  if (!bundle) return [t('mods.notInstalledOrHasErrors')];
  if (bundle.manifest.kind === 'i18n') return [t('mods.languageNotForRuns')];

  const state = gamestate();
  const next = structuredClone(state);
  next.meta.mods = [...state.meta.mods, modRefOf(bundle)];

  return savefileReplace(next, 'mods');
}
