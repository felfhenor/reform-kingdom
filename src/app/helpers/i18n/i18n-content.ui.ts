import { contentName, nodeNameText } from '@helpers/i18n/i18n-content';
import type { IsContentItem } from '@interfaces';
import { get } from 'es-toolkit/compat';

// Content and world-node options carry their English identifier in bindLabel, so search their translation instead.
export function selectOptionSearchText(
  option: unknown,
  bindLabel: string | undefined,
): string {
  if (typeof option !== 'object' || option === null) {
    return String(option ?? '');
  }

  const record = option as Record<string, unknown>;
  if (typeof record['__type'] === 'string' && 'name' in record) {
    return contentName(record as IsContentItem);
  }
  if (typeof record['nodeName'] === 'string') {
    return nodeNameText(record['nodeName']);
  }

  const label: unknown = bindLabel ? get(option, bindLabel) : undefined;
  return typeof label === 'string' || typeof label === 'number'
    ? String(label)
    : '';
}

// Matches ng-select's own default, which ignores accents and case.
function searchFold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

export function selectOptionMatches(
  term: string,
  option: unknown,
  bindLabel: string | undefined,
): boolean {
  return searchFold(selectOptionSearchText(option, bindLabel)).includes(
    searchFold(term),
  );
}
