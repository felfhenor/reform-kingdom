import { ffIsPageVisible } from '@ff/dom/ff-page-visibility';
import { Subject } from 'rxjs';

const heroLevelUpVfx = new Subject<string>();
export const heroLevelUpVfx$ = heroLevelUpVfx.asObservable();

export function heroLevelUpVfxEmit(characterId: string): void {
  if (!ffIsPageVisible()) return;

  heroLevelUpVfx.next(characterId);
}
