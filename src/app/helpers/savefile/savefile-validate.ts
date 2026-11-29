import { t } from '@helpers/i18n/i18n';
import type { GameState } from '@interfaces';
import { isPlainObject } from 'es-toolkit';

// Only checks fields every save has had since the first release, so old-but-migratable saves still pass.
export function savefileValidationErrors(state: unknown): string[] {
  if (!isPlainObject(state)) return [t('savefileValidate.theSavefileIsNot')];

  const errors: string[] = [];

  if (!isPlainObject(state['meta']))
    errors.push(t('savefileValidate.metadataMissing'));
  if (typeof state['gameId'] !== 'string')
    errors.push(t('savefileValidate.gameIdMissing'));

  const clock = state['clock'];
  if (!isPlainObject(clock) || typeof clock['numTicks'] !== 'number') {
    errors.push(t('savefileValidate.clockMissing'));
  }

  const world = state['world'];
  if (!isPlainObject(world)) {
    errors.push(t('savefileValidate.worldMissing'));
  } else if (world['party'] !== undefined && !Array.isArray(world['party'])) {
    errors.push(t('savefileValidate.partyDataIsCorrupt'));
  }

  return errors;
}

export function savefileIsValid(state: unknown): state is GameState {
  return savefileValidationErrors(state).length === 0;
}

export function savefileIsWorthKeeping(state: unknown): state is GameState {
  return savefileIsValid(state) && state.meta.isSetup === true;
}
