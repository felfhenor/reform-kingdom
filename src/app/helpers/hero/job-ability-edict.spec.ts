import {
  jobAbilityShrineBoostAstralDuration,
  jobAbilityShrineBoostStrength,
} from '@helpers/hero/job-ability-edict';
import type { GameState } from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';
import { abilityJobContent, buildAbilityHero } from '@/testing/job-ability';

function seedHealer(edit: (state: GameState) => void = () => {}): void {
  seedGamestate((state) => {
    state.world.party = [buildAbilityHero('Healer', 1)];
    edit(state);
  });
}

beforeEach(() => {
  seedContent(abilityJobContent('Healer', [['ShrineDurationBoost', 1, 0.5]]));
});

describe('Sanctified Incantations rerouting', () => {
  it('extends astral spells once shrines are gone', () => {
    seedHealer(
      (state) => (state.globalEffectSums.removedWorldNodeTypes.Shrine = true),
    );

    expect(jobAbilityShrineBoostAstralDuration()).toBe(0.5);
    expect(jobAbilityShrineBoostStrength()).toBe(0);
  });

  it('strengthens shrine buffs once they are permanent', () => {
    seedHealer((state) => (state.globalEffectSums.shrineBuffsPermanent = true));

    expect(jobAbilityShrineBoostStrength()).toBe(0.5);
    expect(jobAbilityShrineBoostAstralDuration()).toBe(0);
  });
});
