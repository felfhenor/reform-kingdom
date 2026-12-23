import { environment } from '@environments/environment';
import { isDemoBuild } from '@helpers/demo/demo';
import { localStorageSignal } from '@helpers/engine/signal';
import { t } from '@helpers/i18n/i18n';
import { modsImportZip } from '@helpers/mod/mod-install.ui';
import type {
  ModioAuth,
  ModioMod,
  ModioPage,
  ModioSearch,
  ModioToken,
} from '@interfaces';

export const MODIO_PAGE_SIZE = 10;

// The demo only takes translation mods, so it only lists mods carrying this mod.io tag.
const MODIO_TRANSLATION_TAG = 'Translation';

function modioDemoFilter(): Record<string, string> {
  return isDemoBuild() ? { tags: MODIO_TRANSLATION_TAG } : {};
}

export const modioAuth = localStorageSignal<ModioAuth | undefined>(
  'modioAuth',
  undefined,
);

export const MODIO_GAME_URL = environment.modio.siteUrl;

export function modioIsConfigured(): boolean {
  return !!environment.modio.apiKey;
}

export function modioIsSignedIn(): boolean {
  const auth = modioAuth();
  return !!auth && auth.expires > Date.now();
}

function modioUrl(path: string, params: Record<string, string> = {}): string {
  const query = new URLSearchParams({
    api_key: environment.modio.apiKey,
    ...params,
  });
  return `${environment.modio.url}${path}?${query.toString()}`;
}

async function modioFetch<T>(
  path: string,
  init: RequestInit = {},
  params: Record<string, string> = {},
): Promise<T> {
  const auth = modioIsSignedIn() ? modioAuth() : undefined;
  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    ...(auth ? { Authorization: `Bearer ${auth.token}` } : {}),
  };
  const response = await fetch(modioUrl(path, params), { ...init, headers });
  // A revoked token would otherwise fail every later request, sign-in included.
  if (response.status === 401) modioSignOut();
  if (!response.ok)
    throw new Error(t('mods.modioResponded', { status: response.status }));
  return response.status === 204 ? (undefined as T) : response.json();
}

export async function modioRequestCode(email: string): Promise<void> {
  await modioFetch('/oauth/emailrequest', {
    method: 'POST',
    body: new URLSearchParams({ email }).toString(),
  });
}

export async function modioExchangeCode(code: string): Promise<void> {
  const result = await modioFetch<ModioToken>('/oauth/emailexchange', {
    method: 'POST',
    body: new URLSearchParams({ security_code: code }).toString(),
  });
  modioAuth.set({
    token: result.access_token,
    expires: result.date_expires * 1000,
  });
}

export function modioSignOut(): void {
  modioAuth.set(undefined);
}

export function modioSearchMods(search: ModioSearch): Promise<ModioPage> {
  return modioFetch(
    `/games/${environment.modio.gameId}/mods`,
    {},
    {
      _limit: String(MODIO_PAGE_SIZE),
      _offset: String(search.offset),
      _sort: search.sort,
      ...(search.query ? { 'name-lk': `*${search.query}*` } : {}),
      ...modioDemoFilter(),
    },
  );
}

export async function modioSubscribedMods(): Promise<ModioMod[]> {
  const page = await modioFetch<ModioPage>(
    '/me/subscribed',
    {},
    {
      game_id: String(environment.modio.gameId),
      ...modioDemoFilter(),
    },
  );
  return page.data;
}

function modioSubscription(modId: number, method: 'POST' | 'DELETE') {
  return modioFetch(
    `/games/${environment.modio.gameId}/mods/${modId}/subscribe`,
    { method },
  );
}

// Downloads a fresh copy, since the signed download link expires.
export async function modioInstall(mod: ModioMod): Promise<string[]> {
  const fresh = await modioFetch<ModioMod>(
    `/games/${environment.modio.gameId}/mods/${mod.id}`,
  );
  const response = await fetch(fresh.modfile.download.binary_url);
  if (!response.ok)
    return [t('mods.downloadFailed', { status: response.status })];

  const errors = await modsImportZip(await response.blob(), {
    modioId: mod.id,
    logoUrl: fresh.logo?.thumb_320x180,
    profileUrl: fresh.profile_url,
  });
  if (errors.length === 0 && modioIsSignedIn()) {
    await modioSubscription(mod.id, 'POST').catch(() => undefined);
  }
  return errors;
}

export async function modioUnsubscribe(modId: number): Promise<void> {
  if (!modioIsSignedIn()) return;
  await modioSubscription(modId, 'DELETE').catch(() => undefined);
}
