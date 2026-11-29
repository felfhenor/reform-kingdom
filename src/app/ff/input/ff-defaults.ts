import type { FFI18nKey } from '@ff/interfaces/ff-input';
import { get } from 'es-toolkit/compat';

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
};

export function ffTranslateDefault(key: FFI18nKey): string {
  return FF_I18N_DEFAULTS[key];
}

export function ffReducedMotionDefault(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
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
