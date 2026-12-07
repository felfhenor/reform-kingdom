import { defaultGameState } from '@helpers/defaults';
import { defaultLegacy } from '@helpers/legacy/legacy';
import {
  savefileBackupCreate,
  savefileBackupIsDuplicate,
  savefileBackupIsWellFormed,
  savefileBackupsAdd,
  savefileBackupsNewestFirst,
} from '@helpers/savefile/savefile-backup';
import type { GameState, SavefileBackupReason } from '@interfaces';
import { omit } from 'es-toolkit';
import { describe, expect, it } from 'vitest';

function stateAtTick(numTicks: number, gameId = 'game-1'): GameState {
  const state = defaultGameState();
  state.gameId = gameId as GameState['gameId'];
  state.clock.numTicks = numTicks;
  return state;
}

describe('savefileBackupIsDuplicate', () => {
  it.each<
    [
      string,
      {
        existingReason: SavefileBackupReason;
        state: GameState;
        reason: SavefileBackupReason;
        expected: boolean;
      },
    ]
  >([
    [
      'matches the same game at the same tick',
      {
        existingReason: 'load',
        state: stateAtTick(50),
        reason: 'load',
        expected: true,
      },
    ],
    [
      'does not match later progress in the same game',
      {
        existingReason: 'load',
        state: stateAtTick(51),
        reason: 'load',
        expected: false,
      },
    ],
    [
      'does not match a different game at the same tick',
      {
        existingReason: 'load',
        state: stateAtTick(50, 'game-2'),
        reason: 'load',
        expected: false,
      },
    ],
    [
      'does not let a periodic copy stand in for a safety backup',
      {
        existingReason: 'periodic',
        state: stateAtTick(50),
        reason: 'restore',
        expected: false,
      },
    ],
  ])('%s', (_title, { existingReason, state, reason, expected }) => {
    const existing = [
      savefileBackupCreate(
        stateAtTick(50),
        existingReason,
        1000,
        defaultLegacy(),
      ),
    ];

    expect(savefileBackupIsDuplicate(state, reason, existing)).toBe(expected);
  });
});

describe('savefileBackupsAdd', () => {
  it('keeps only the newest entries up to the cap', () => {
    const backups = [1000, 2000, 3000].map((at) =>
      savefileBackupCreate(stateAtTick(at), 'load', at, defaultLegacy()),
    );
    const added = savefileBackupsAdd(
      backups,
      savefileBackupCreate(stateAtTick(4000), 'import', 4000, defaultLegacy()),
      3,
      5,
    );

    expect(added.map((backup) => backup.createdAt)).toEqual([4000, 3000, 2000]);
  });

  it('never rolls safety backups out for periodic ones', () => {
    const backups = [1000, 2000, 3000].map((at) =>
      savefileBackupCreate(stateAtTick(at), 'periodic', at, defaultLegacy()),
    );
    backups.push(
      savefileBackupCreate(stateAtTick(500), 'load', 500, defaultLegacy()),
    );
    const added = savefileBackupsAdd(
      backups,
      savefileBackupCreate(
        stateAtTick(4000),
        'periodic',
        4000,
        defaultLegacy(),
      ),
      3,
      3,
    );

    expect(added.map((backup) => backup.createdAt)).toEqual([
      4000, 3000, 2000, 500,
    ]);
  });
});

describe('savefileBackupsNewestFirst', () => {
  it('drops copies of the same backup found in both browser and disk storage', () => {
    const backup = savefileBackupCreate(
      stateAtTick(1),
      'load',
      1000,
      defaultLegacy(),
    );
    const older = savefileBackupCreate(
      stateAtTick(0),
      'load',
      500,
      defaultLegacy(),
    );

    expect(savefileBackupsNewestFirst([older, backup, { ...backup }])).toEqual([
      backup,
      older,
    ]);
  });
});

describe('savefileBackupIsWellFormed', () => {
  const backup = savefileBackupCreate(
    stateAtTick(1),
    'load',
    1000,
    defaultLegacy(),
  );

  it.each<[string, { value: unknown; expected: boolean }]>([
    ['accepts a created backup', { value: backup, expected: true }],
    [
      'accepts a backup made before Legacy was backed up',
      { value: omit(backup, ['legacy']), expected: true },
    ],
    [
      'rejects a backup whose state is corrupt',
      { value: { id: 'backup-1', createdAt: 1, state: {} }, expected: false },
    ],
    ['rejects non-objects', { value: undefined, expected: false }],
  ])('%s', (_title, { value, expected }) => {
    expect(savefileBackupIsWellFormed(value)).toBe(expected);
  });
});
