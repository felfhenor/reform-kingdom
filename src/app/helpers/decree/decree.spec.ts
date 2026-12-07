import { DECREE_CLAUSE_CAP } from '@helpers/config';
import {
  backfillDecreeClauseRiskTolerance,
  decreeClauseAdd,
  decreeClauseConflicts,
  decreeClauseReorder,
  decreeClauses,
  pruneInvalidDecreeGatherClauses,
} from '@helpers/decree/decree';
import type {
  DecreeClause,
  DecreeClauseAction,
  DecreeClauseId,
  GameState,
  ItemId,
  MaterialId,
} from '@interfaces';
import { describe, expect, it } from 'vitest';

import { captureAnalyticsEvents } from '@/testing/analytics';
import { decreeClause } from '@/testing/decree';
import { inTick, seedGamestate } from '@/testing/gamestate';

function withId(id: string, action: DecreeClauseAction) {
  return decreeClause(action, { id: id as DecreeClauseId });
}

function seedDecree(
  clauses: DecreeClause[],
  edit?: (state: GameState) => void,
): void {
  seedGamestate((state) => {
    state.world.autoMode.clauses = clauses;
    edit?.(state);
  });
}

function clauseIds() {
  return decreeClauses().map((clause) => clause.id);
}

const autoFarm = withId('auto-farm', {
  type: 'AutoFarmNode',
  nodeName: 'Forest Ruins',
});

// Clauses that never conflict with each other, to fill the decree up to its cap.
function distinctClauses(count: number) {
  return Array.from({ length: count }, (_, i) =>
    withId(`clause-${i}`, {
      type: 'DefendTowns',
      riskTolerance: 'Low',
      townName: `Town ${i}`,
    }),
  );
}

describe('decreeClauseAdd', () => {
  it('puts a new enabled clause with no failures at the top', () => {
    const existing = withId('existing', {
      type: 'LevelUpParty',
      riskTolerance: 'Low',
    });
    seedDecree([existing]);
    const events = captureAnalyticsEvents();

    expect(inTick(() => decreeClauseAdd({ type: 'ReturnToKingdom' }))).toBe(
      true,
    );

    expect(decreeClauses()).toEqual([
      {
        type: 'ReturnToKingdom',
        id: expect.any(String),
        enabled: true,
        failureCount: 0,
      },
      existing,
    ]);
    expect(events).toEqual(['Decree:Clause:Add']);
  });

  it('refuses a clause that conflicts with one already in the decree', () => {
    seedDecree([decreeClause({ type: 'ReturnToKingdom' })]);

    expect(inTick(() => decreeClauseAdd({ type: 'ReturnToKingdom' }))).toBe(
      false,
    );
    expect(decreeClauses()).toHaveLength(1);
  });

  it('refuses a clause once the decree is at its cap, boosts included', () => {
    seedDecree(distinctClauses(DECREE_CLAUSE_CAP));
    expect(inTick(() => decreeClauseAdd({ type: 'ReturnToKingdom' }))).toBe(
      false,
    );
    expect(decreeClauses()).toHaveLength(DECREE_CLAUSE_CAP);

    seedDecree(
      distinctClauses(DECREE_CLAUSE_CAP),
      (state) => (state.globalEffectSums.decreeClauseCapBoost = 1),
    );
    expect(inTick(() => decreeClauseAdd({ type: 'ReturnToKingdom' }))).toBe(
      true,
    );
  });

  it('slots in under a pinned auto-farm, which does not count toward the cap', () => {
    seedDecree([autoFarm, ...distinctClauses(DECREE_CLAUSE_CAP - 1)]);

    expect(inTick(() => decreeClauseAdd({ type: 'ReturnToKingdom' }))).toBe(
      true,
    );
    expect(clauseIds()[0]).toBe('auto-farm');
    expect(decreeClauses()[1].type).toBe('ReturnToKingdom');
  });
});

describe('decreeClauseConflicts', () => {
  const wood = 'wood' as MaterialId;
  const bone = { itemId: 'bone' as ItemId };

  it.each<
    [
      string,
      {
        existing: DecreeClauseAction;
        incoming: DecreeClauseAction;
        conflicts: boolean;
      },
    ]
  >([
    [
      'flags two clauses of the same type as conflicting regardless of risk tolerance',
      {
        existing: { type: 'LevelUpParty', riskTolerance: 'Low' },
        incoming: { type: 'LevelUpParty', riskTolerance: 'High' },
        conflicts: true,
      },
    ],
    [
      'does not flag different clause types as conflicting',
      {
        existing: { type: 'LevelUpParty', riskTolerance: 'Medium' },
        incoming: { type: 'FinishUnfinishedAreas', riskTolerance: 'Medium' },
        conflicts: false,
      },
    ],
    [
      'flags two GatherMaterial clauses for the same material regardless of quantity',
      {
        existing: {
          type: 'GatherMaterial',
          materialId: wood,
          targetQuantity: 100,
        },
        incoming: {
          type: 'GatherMaterial',
          materialId: wood,
          targetQuantity: 20,
        },
        conflicts: true,
      },
    ],
    [
      'does not flag GatherMaterial clauses for the same material at different pinned locations',
      {
        existing: {
          type: 'GatherMaterial',
          materialId: wood,
          nodeName: 'Grove',
          targetQuantity: 100,
        },
        incoming: {
          type: 'GatherMaterial',
          materialId: wood,
          nodeName: 'Old Forest',
          targetQuantity: 20,
        },
        conflicts: false,
      },
    ],
    [
      'does not flag GatherMaterial clauses for different materials',
      {
        existing: {
          type: 'GatherMaterial',
          materialId: wood,
          targetQuantity: 100,
        },
        incoming: {
          type: 'GatherMaterial',
          materialId: 'stone' as MaterialId,
          targetQuantity: 20,
        },
        conflicts: false,
      },
    ],
    [
      'flags two FarmNode clauses for the same node and reward regardless of quantity',
      {
        existing: {
          type: 'FarmNode',
          nodeName: 'Forest Ruins',
          reward: bone,
          targetQuantity: 100,
        },
        incoming: {
          type: 'FarmNode',
          nodeName: 'Forest Ruins',
          reward: bone,
          targetQuantity: 5,
        },
        conflicts: true,
      },
    ],
    [
      'does not flag FarmNode clauses for the same node but a different reward',
      {
        existing: {
          type: 'FarmNode',
          nodeName: 'Forest Ruins',
          reward: bone,
          targetQuantity: 100,
        },
        incoming: {
          type: 'FarmNode',
          nodeName: 'Forest Ruins',
          reward: { itemId: 'ash' as ItemId },
          targetQuantity: 100,
        },
        conflicts: false,
      },
    ],
    [
      'flags two DefendTowns clauses targeting the same town',
      {
        existing: {
          type: 'DefendTowns',
          riskTolerance: 'Low',
          townName: 'Larsia',
        },
        incoming: {
          type: 'DefendTowns',
          riskTolerance: 'High',
          townName: 'Larsia',
        },
        conflicts: true,
      },
    ],
    [
      'does not flag DefendTowns clauses targeting different towns',
      {
        existing: {
          type: 'DefendTowns',
          riskTolerance: 'Low',
          townName: 'Larsia',
        },
        incoming: {
          type: 'DefendTowns',
          riskTolerance: 'Low',
          townName: 'Carrina',
        },
        conflicts: false,
      },
    ],
    [
      'does not flag FarmNode clauses for the same reward at a different node',
      {
        existing: {
          type: 'FarmNode',
          nodeName: 'Forest Ruins',
          reward: bone,
          targetQuantity: 100,
        },
        incoming: {
          type: 'FarmNode',
          nodeName: 'Old Ruins',
          reward: bone,
          targetQuantity: 100,
        },
        conflicts: false,
      },
    ],
  ])('%s', (_title, { existing, incoming, conflicts }) => {
    expect(decreeClauseConflicts(incoming, [decreeClause(existing)])).toBe(
      conflicts,
    );
  });
});

describe('decreeClauseReorder', () => {
  it('moves a clause to a new position', () => {
    seedDecree(distinctClauses(3));

    inTick(() => decreeClauseReorder(0, 2));

    expect(clauseIds()).toEqual(['clause-1', 'clause-2', 'clause-0']);
  });

  it('keeps a pinned auto-farm on top', () => {
    seedDecree([autoFarm, ...distinctClauses(2)]);

    inTick(() => decreeClauseReorder(0, 2));
    inTick(() => decreeClauseReorder(2, 0));

    expect(clauseIds()).toEqual(['auto-farm', 'clause-1', 'clause-0']);
  });

  it('ignores a move from a position with no clause', () => {
    seedDecree(distinctClauses(2));

    inTick(() => decreeClauseReorder(5, 0));

    expect(clauseIds()).toEqual(['clause-0', 'clause-1']);
  });
});

describe('pruneInvalidDecreeGatherClauses', () => {
  it('drops gather clauses for materials no node produces, leaving other clauses', () => {
    const gather = (materialId: string) =>
      withId(materialId, {
        type: 'GatherMaterial',
        materialId: materialId as MaterialId,
        targetQuantity: 1000,
      });
    const goHome = decreeClause({ type: 'ReturnToKingdom' });

    expect(
      pruneInvalidDecreeGatherClauses(
        [gather('wergen-stick'), gather('copper-ore'), goHome],
        ['copper-ore' as MaterialId],
      ),
    ).toEqual([gather('copper-ore'), goHome]);
  });
});

describe('backfillDecreeClauseRiskTolerance', () => {
  // Saved before clauses carried their own risk tolerance.
  const legacy = (type: 'LevelUpParty' | 'FinishUnfinishedAreas') =>
    ({ id: type, type, enabled: true, failureCount: 0 }) as DecreeClause;

  it('gives risk-aware clauses missing a tolerance the legacy one', () => {
    expect(
      backfillDecreeClauseRiskTolerance(
        [legacy('LevelUpParty'), legacy('FinishUnfinishedAreas')],
        'Low',
      ).map((clause) =>
        'riskTolerance' in clause ? clause.riskTolerance : undefined,
      ),
    ).toEqual(['Low', 'Low']);
  });

  it('keeps an existing tolerance, and leaves other clause types alone', () => {
    const clauses = [
      decreeClause({ type: 'LevelUpParty', riskTolerance: 'Low' }),
      decreeClause({ type: 'ReturnToKingdom' }),
    ];

    expect(backfillDecreeClauseRiskTolerance(clauses, 'High')).toEqual(clauses);
  });
});
