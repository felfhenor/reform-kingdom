import { ffIsPageVisible } from '@felfhenor/ui/core';
import { Subject } from 'rxjs';

const heroLevelUpVfx = new Subject<string>();
export const heroLevelUpVfx$ = heroLevelUpVfx.asObservable();

export function heroLevelUpVfxEmit(characterId: string): void {
  if (!ffIsPageVisible()) return;

  heroLevelUpVfx.next(characterId);
}
