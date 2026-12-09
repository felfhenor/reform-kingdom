import { workerAssignmentKind } from '@helpers/worker/worker-assignment.ui';
import { workerOrderCount } from '@helpers/worker/worker-order';
import type {
  WorkerAssignment,
  WorkerOrderDraft,
  WorkerState,
} from '@interfaces';
import { isEqual, omit } from 'es-toolkit/compat';

export function workerAssignmentSameJob(
  a?: WorkerAssignment | null,
  b?: WorkerAssignment | null,
): boolean {
  if (!a || !b) return !a && !b;
  return isEqual(omit(a, ['remaining']), omit(b, ['remaining']));
}

function workerAssignmentOrder(
  assignment: WorkerAssignment,
): WorkerOrderDraft | undefined {
  const kind = workerAssignmentKind(assignment);
  if (!kind) return undefined;
  return 'recipeId' in assignment
    ? { kind, recipeId: assignment.recipeId }
    : { kind, nodeName: assignment.nodeName, itemId: assignment.itemId };
}

// Falls back to the live trip so a worker heading out with no saved job still shows it.
export function workerCurrentOrder(
  worker?: WorkerState,
): WorkerOrderDraft | undefined {
  if (!worker) return undefined;
  if (worker.assignment) return workerAssignmentOrder(worker.assignment);

  const { status } = worker;
  if (status.kind !== 'TravelingTo' && status.kind !== 'Gathering') {
    return undefined;
  }
  return workerAssignmentOrder({
    nodeName: status.nodeName,
    itemId: status.itemId,
  });
}

export function workerOrderSameJob(
  a?: WorkerOrderDraft,
  b?: WorkerOrderDraft,
): boolean {
  return (
    a?.kind === b?.kind &&
    a?.nodeName === b?.nodeName &&
    a?.itemId === b?.itemId &&
    a?.recipeId === b?.recipeId
  );
}

// An unset count follows the saved one, so it always matches.
export function workerOrderMatchesAssignment(
  order: WorkerOrderDraft,
  assignment?: WorkerAssignment | null,
): boolean {
  if (!assignment) return false;
  if (!workerOrderSameJob(order, workerAssignmentOrder(assignment))) {
    return false;
  }
  return (
    order.count === undefined ||
    workerOrderCount(Number(order.count)) === assignment.remaining
  );
}

// A draft survives ticks until its job changes or the saved order catches up to it.
export function workerOrderDraftSurvives(
  draft?: WorkerOrderDraft,
  before?: WorkerAssignment | null,
  after?: WorkerAssignment | null,
): boolean {
  return (
    !!draft &&
    workerAssignmentSameJob(before, after) &&
    !workerOrderMatchesAssignment(draft, after)
  );
}

export function workerOrderCancellable(worker?: WorkerState): boolean {
  const status = worker?.status.kind;
  if (status === 'TravelingTo' || status === 'Gathering') return true;
  if (status === 'Crafting') return true;
  return (
    status === 'TravelingBack' &&
    !!worker?.assignment &&
    'recipeId' in worker.assignment
  );
}
