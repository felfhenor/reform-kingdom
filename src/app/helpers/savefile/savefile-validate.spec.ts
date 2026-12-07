import { defaultGameState } from '@helpers/defaults';
import { t } from '@helpers/i18n/i18n';
import {
  savefileIsValid,
  savefileIsWorthKeeping,
  savefileValidationErrors,
} from '@helpers/savefile/savefile-validate';
import { describe, expect, it } from 'vitest';

describe('savefileValidationErrors', () => {
  it.each([
    ['accepts a default game state', { state: defaultGameState() }],
    [
      'accepts a pre-party save whose world has no party yet',
      { state: { ...defaultGameState(), world: {} } },
    ],
  ])('%s', (_title, { state }) => {
    expect(savefileValidationErrors(state)).toEqual([]);
  });

  it.each([undefined, null, 'save', 42, []])(
    'rejects non-object %s',
    (value) => {
      expect(savefileValidationErrors(value)).toHaveLength(1);
    },
  );

  it('reports each missing core section', () => {
    const errors = savefileValidationErrors({ world: { party: {} } });

    expect(errors).toEqual([
      t('savefileValidate.metadataMissing'),
      t('savefileValidate.gameIdMissing'),
      t('savefileValidate.clockMissing'),
      t('savefileValidate.partyDataIsCorrupt'),
    ]);
  });

  it('rejects a clock without a tick count', () => {
    const state = { ...defaultGameState(), clock: {} };

    expect(savefileIsValid(state)).toBe(false);
  });
});

describe('savefileIsWorthKeeping', () => {
  const setUp = defaultGameState();
  setUp.meta.isSetup = true;

  it.each<[string, { state: unknown; expected: boolean }]>([
    [
      'skips a valid save that was never set up',
      { state: defaultGameState(), expected: false },
    ],
    ['keeps a valid, set-up save', { state: setUp, expected: true }],
    [
      'skips an invalid save even if flagged as set up',
      { state: { meta: { isSetup: true } }, expected: false },
    ],
  ])('%s', (_title, { state, expected }) => {
    expect(savefileIsWorthKeeping(state)).toBe(expected);
  });
});
