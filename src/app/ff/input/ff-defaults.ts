import type { Signal } from '@angular/core';
import { signal } from '@angular/core';
import type { FFI18nKey, FFI18nParams } from '@ff/interfaces/ff-input';
import { get } from 'es-toolkit/compat';

// Global, so callers may only use it with replace/matchAll (never test, which keeps lastIndex).
export const FF_PLACEHOLDER_PATTERN = /\{\{\s*([\w.]+)\s*\}\}/g;

export const FF_I18N_DEFAULTS: Record<FFI18nKey, string> = {
  'gamepad.adjust': 'Adjust',
  'gamepad.back': 'Back',
  'gamepad.cancel': 'Cancel',
  'gamepad.choose': 'Choose',
  'gamepad.drop': 'Drop',
  'gamepad.edit': 'Edit',
  'gamepad.move': 'Move',
  'gamepad.none': 'None',
  'gamepad.page': 'Page',
  'gamepad.select': 'Select',
  'gamepad.type': 'Type',
  'numberPopup.done': 'Done',
  'ffTriggerTabsDirective.switchTab': 'Switch Tab',
  'gamepad.close': 'Close',
  'pagePagedGrid.previousPage': 'Previous Page',
  'pagePagedGrid.nextPage': 'Next Page',
  'pagePagedGrid.page': 'Page',
  'pagePagedGrid.page2': 'Page {{ page }} / {{ totalPages }}',
  'pagePagedGrid.searchByNameOr': 'Search by name or description...',
  'pagePagedGrid.noResultsFound': 'No results found.',
  'gamepad.confirm': 'Confirm',
  'gamepad.inspect': 'Inspect',
  'gamepad.browse': 'Browse',
};

// Plain substitution; unknown placeholders are left in place.
export function ffFillPlaceholders(
  template: string,
  params: FFI18nParams = {},
): string {
  return template.replace(FF_PLACEHOLDER_PATTERN, (match, key: string) =>
    key in params ? String(params[key] ?? '') : match,
  );
}

export function ffTranslateDefault(
  key: FFI18nKey,
  params?: FFI18nParams,
): string {
  return ffFillPlaceholders(FF_I18N_DEFAULTS[key], params);
}

export function ffSpriteFrameDefault(): undefined {
  return undefined;
}

// Follows OS changes so readers that track it (e.g. the document theme) stay current.
export function ffReducedMotionSignal(): Signal<boolean> {
  const query = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = signal(query.matches);
  query.addEventListener('change', (event) => reduced.set(event.matches));
  return reduced.asReadonly();
}

export function ffSelectSearchTextDefault(
  option: unknown,
  bindLabel?: string,
): string {
  if (typeof option !== 'object' || option === null) {
    return String(option ?? '');
  }

  const label: unknown = bindLabel ? get(option, bindLabel) : undefined;
  return typeof label === 'string' || typeof label === 'number'
    ? String(label)
    : '';
}
