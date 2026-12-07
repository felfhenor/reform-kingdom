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
  it('flags two clauses of the same type as conflicting regardless of risk tolerance', () => {
    const existing = [
      decreeClause({ type: 'LevelUpParty', riskTolerance: 'Low' }),
    ];

    expect(
      decreeClauseConflicts(
        { type: 'LevelUpParty', riskTolerance: 'High' },
        existing,
      ),
    ).toBe(true);
  });

  it('does not flag different clause types as conflicting', () => {
    const existing = [
      decreeClause({ type: 'LevelUpParty', riskTolerance: 'Medium' }),
    ];

    expect(
      decreeClauseConflicts(
        { type: 'FinishUnfinishedAreas', riskTolerance: 'Medium' },
        existing,
      ),
    ).toBe(false);
  });

  it('flags two GatherMaterial clauses for the same material regardless of quantity', () => {
    const existing = [
      decreeClause({
        type: 'GatherMaterial',
        materialId: 'wood' as MaterialId,
        targetQuantity: 100,
      }),
    ];

    expect(
      decreeClauseConflicts(
        {
          type: 'GatherMaterial',
          materialId: 'wood' as MaterialId,
          targetQuantity: 20,
        },
        existing,
      ),
    ).toBe(true);
  });

  it('does not flag GatherMaterial clauses for the same material at different pinned locations', () => {
    const existing = [
      decreeClause({
        type: 'GatherMaterial',
        materialId: 'wood' as MaterialId,
        nodeName: 'Grove',
        targetQuantity: 100,
      }),
    ];

    expect(
      decreeClauseConflicts(
        {
          type: 'GatherMaterial',
          materialId: 'wood' as MaterialId,
          nodeName: 'Old Forest',
          targetQuantity: 20,
        },
        existing,
      ),
    ).toBe(false);
  });

  it('does not flag GatherMaterial clauses for different materials', () => {
    const existing = [
      decreeClause({
        type: 'GatherMaterial',
        materialId: 'wood' as MaterialId,
        targetQuantity: 100,
      }),
    ];

    expect(
      decreeClauseConflicts(
        {
          type: 'GatherMaterial',
          materialId: 'stone' as MaterialId,
          targetQuantity: 20,
        },
        existing,
      ),
    ).toBe(false);
  });

  it('flags two FarmNode clauses for the same node and reward regardless of quantity', () => {
    const existing = [
      decreeClause({
        type: 'FarmNode',
        nodeName: 'Forest Ruins',
        reward: { itemId: 'bone' as ItemId },
        targetQuantity: 100,
      }),
    ];

    expect(
      decreeClauseConflicts(
        {
          type: 'FarmNode',
          nodeName: 'Forest Ruins',
          reward: { itemId: 'bone' as ItemId },
          targetQuantity: 5,
        },
        existing,
      ),
    ).toBe(true);
  });

  it('does not flag FarmNode clauses for the same node but a different reward', () => {
    const existing = [
      decreeClause({
        type: 'FarmNode',
        nodeName: 'Forest Ruins',
        reward: { itemId: 'bone' as ItemId },
        targetQuantity: 100,
      }),
    ];

    expect(
      decreeClauseConflicts(
        {
          type: 'FarmNode',
          nodeName: 'Forest Ruins',
          reward: { itemId: 'ash' as ItemId },
          targetQuantity: 100,
        },
        existing,
      ),
    ).toBe(false);
  });

  it('flags two DefendTowns clauses targeting the same town', () => {
    const existing = [
      decreeClause({
        type: 'DefendTowns',
        riskTolerance: 'Low',
        townName: 'Larsia',
      }),
    ];

    expect(
      decreeClauseConflicts(
        { type: 'DefendTowns', riskTolerance: 'High', townName: 'Larsia' },
        existing,
      ),
    ).toBe(true);
  });

  it('does not flag DefendTowns clauses targeting different towns', () => {
    const existing = [
      decreeClause({
        type: 'DefendTowns',
        riskTolerance: 'Low',
        townName: 'Larsia',
      }),
    ];

    expect(
      decreeClauseConflicts(
        { type: 'DefendTowns', riskTolerance: 'Low', townName: 'Carrina' },
        existing,
      ),
    ).toBe(false);
  });

  it('does not flag FarmNode clauses for the same reward at a different node', () => {
    const existing = [
      decreeClause({
        type: 'FarmNode',
        nodeName: 'Forest Ruins',
        reward: { itemId: 'bone' as ItemId },
        targetQuantity: 100,
      }),
    ];

    expect(
      decreeClauseConflicts(
        {
          type: 'FarmNode',
          nodeName: 'Old Ruins',
          reward: { itemId: 'bone' as ItemId },
          targetQuantity: 100,
        },
        existing,
      ),
    ).toBe(false);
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
