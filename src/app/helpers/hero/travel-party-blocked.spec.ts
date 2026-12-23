import { ensureGlobalEffect } from '@helpers/content/ensure-globaleffect';
import { travelPartyBlockedReason } from '@helpers/hero/travel-party-blocked';
import { t } from '@helpers/i18n/i18n';
import type { Combat, GameState, GlobalEffectId } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

function activeEffect(state: GameState, name: string): void {
  state.globalEffects.push({
    id: name as GlobalEffectId,
    startTick: 0,
    expiresAtTick: 999,
  } as GameState['globalEffects'][number]);
}

describe('travelPartyBlockedReason', () => {
  it.each([
    ['has no reason for an idle party', () => {}, undefined],
    [
      'names combat',
      (state: GameState) => {
        state.world.combat = {} as Combat;
      },
      'travel.inCombat',
    ],
    [
      'names Deaths Door',
      (state: GameState) => activeEffect(state, 'Deaths Door'),
      'travel.atDeathsDoor',
    ],
    [
      'names Healing',
      (state: GameState) => activeEffect(state, 'Healing'),
      'travel.healing',
    ],
  ] as const)('%s', (_title, edit, expected) => {
    seedContent(
      ['Deaths Door', 'Healing'].map((name) =>
        ensureGlobalEffect({ id: name as GlobalEffectId, name }),
      ),
    );
    seedGamestate(edit);

    expect(travelPartyBlockedReason()).toBe(expected ? t(expected) : undefined);
  });
});
