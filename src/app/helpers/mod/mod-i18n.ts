import type { Signal } from '@angular/core';
import { signal } from '@angular/core';
import type { I18nLanguageData } from '@interfaces';

// The applied content mods' own text, by locale, in load order; the active language picks its locale from each.
const _modLocaleTables = signal<Record<string, I18nLanguageData>[]>([]);
export const modLocaleTables: Signal<Record<string, I18nLanguageData>[]> =
  _modLocaleTables.asReadonly();

export function setModLocaleTables(
  tables: Record<string, I18nLanguageData>[],
): void {
  _modLocaleTables.set(tables);
}
