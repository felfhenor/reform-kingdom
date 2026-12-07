// @vitest-environment jsdom
import {
  combatantDamageEventEmit,
  combatantDamageEvents,
} from '@helpers/combat/combat-damage-events';
import { beforeEach, describe, expect, it } from 'vitest';

describe('combatantDamageEventEmit', () => {
  beforeEach(() => {
    combatantDamageEvents.set([]);
  });

  it('appends a new event with the given combatantId, amount and variant, including on a zero-amount event', () => {
    combatantDamageEventEmit('hero-1', -25, 'critical');
    combatantDamageEventEmit('hero-1', 0, 'miss');

    expect(combatantDamageEvents()).toMatchObject([
      { combatantId: 'hero-1', amount: -25, variant: 'critical' },
      { combatantId: 'hero-1', amount: 0, variant: 'miss' },
    ]);
  });
});
