import { contentName, nodeNameText } from '@helpers/i18n/i18n-content';
import type { IsContentItem } from '@interfaces';
import { get } from 'es-toolkit/compat';

// Content and world-node options carry their English identifier in bindLabel, so search their translation instead.
export function selectOptionSearchText(
  option: unknown,
  bindLabel: string | undefined,
): string {
  const record = option as Record<string, unknown> | null;
  if (typeof record?.['__type'] === 'string' && 'name' in record) {
    return contentName(record as IsContentItem);
  }
  if (typeof record?.['nodeName'] === 'string') {
    return nodeNameText(record['nodeName']);
  }

  const label: unknown = bindLabel ? get(option, bindLabel) : option;
  return typeof label === 'string' || typeof label === 'number'
    ? String(label)
    : '';
}

export function selectOptionMatches(
  term: string,
  option: unknown,
  bindLabel: string | undefined,
): boolean {
  return selectOptionSearchText(option, bindLabel)
    .toLowerCase()
    .includes(term.toLowerCase());
}
