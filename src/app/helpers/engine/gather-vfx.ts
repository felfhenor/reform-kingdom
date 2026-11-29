import { ffIsPageVisible } from '@ff/dom/ff-page-visibility';
import type { GatherVfxEvent } from '@interfaces';
import { Subject } from 'rxjs';

const gatherVfx = new Subject<GatherVfxEvent>();
export const gatherVfx$ = gatherVfx.asObservable();

export function gatherVfxEmit(event: GatherVfxEvent): void {
  if (!ffIsPageVisible()) return;

  gatherVfx.next(event);
}
