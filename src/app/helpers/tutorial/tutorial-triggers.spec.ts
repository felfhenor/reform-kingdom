import { ensureJob } from '@helpers/content/ensure-job';
import { ensureSkill } from '@helpers/content/ensure-skill';
import { ensureSkillTreeNode } from '@helpers/content/ensure-skilltreenode';
import { skillTreeEarnedSp } from '@helpers/hero/skill-tree';
import { tutorialTriggerSatisfied } from '@helpers/tutorial/tutorial-triggers';
import type { EquipmentSkillId, JobId, SkillTreeNodeId } from '@interfaces';
import { describe, expect, it } from 'vitest';

import { buildCharacter } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

const losingStreak = {
  kind: 'losing-streak',
  losses: 3,
  belowLevel: 10,
} as const;

function seedLosses(level: number, nodeFailureCounts: Record<string, number>) {
  seedGamestate((state) => {
    state.world.party = [buildCharacter({ level })];
    state.world.autoMode.nodeFailureCounts = nodeFailureCounts;
  });
}

describe('tutorialTriggerSatisfied losing-streak', () => {
  it.each<
    [
      string,
      { level: number; losses: Record<string, number>; expected: boolean },
    ]
  >([
    [
      'counts losses across every node',
      { level: 5, losses: { A: 1, B: 2 }, expected: true },
    ],
    [
      'needs the full loss count',
      { level: 5, losses: { A: 2, B: 0 }, expected: false },
    ],
    [
      'stops once the party reaches the level cap',
      { level: 10, losses: { A: 5 }, expected: false },
    ],
  ])('%s', (_title, { level, losses, expected }) => {
    seedLosses(level, losses);
    expect(tutorialTriggerSatisfied(losingStreak)).toBe(expected);
  });
});

describe('tutorialTriggerSatisfied first-burst-skill', () => {
  const burst = ensureSkill({
    id: 'Inferno' as EquipmentSkillId,
    name: 'Inferno',
    special: true,
  });
  const job = ensureJob({ id: 'job-burst' as JobId, name: 'Burster' });
  const infernoNode = ensureSkillTreeNode({
    id: 'inferno-node' as SkillTreeNodeId,
    name: 'Burster: Inferno',
    jobId: job.id,
    level: 5,
    effects: [{ kind: 'GrantSkill', skillId: burst.id }],
  });

  function seedHero(learned: boolean) {
    seedContent([job, infernoNode, burst]);
    seedGamestate((state) => {
      state.world.party = [
        buildCharacter({
          jobId: job.id,
          level: 5,
          skillTreeNodes: { [job.id]: learned ? [infernoNode.id] : [] },
        }),
      ];
    });
  }

  it('fires once a hero knows a burst skill', () => {
    seedHero(true);
    expect(tutorialTriggerSatisfied({ kind: 'first-burst-skill' })).toBe(true);
  });
});

describe('tutorialTriggerSatisfied first-skill-point', () => {
  const job = ensureJob({ id: 'job-sp' as JobId, name: 'Pointer' });

  const level = 5;

  function seedHero(learnedCount: number) {
    seedContent([job]);
    seedGamestate((state) => {
      state.world.party = [
        buildCharacter({
          jobId: job.id,
          level,
          skillTreeNodes: {
            [job.id]: Array.from(
              { length: learnedCount },
              (_, i) => `node-${i}` as SkillTreeNodeId,
            ),
          },
        }),
      ];
    });
  }

  it('fires once a hero has a skill point to spend', () => {
    seedHero(skillTreeEarnedSp(level) - 1);
    expect(tutorialTriggerSatisfied({ kind: 'first-skill-point' })).toBe(true);
  });

  it('waits while every point is spent', () => {
    seedHero(skillTreeEarnedSp(level));
    expect(tutorialTriggerSatisfied({ kind: 'first-skill-point' })).toBe(false);
  });
});
