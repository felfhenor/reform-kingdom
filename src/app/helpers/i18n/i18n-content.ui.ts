import { ffSelectSearchTextDefault } from '@ff/input/ff-defaults';
import { contentName, nodeNameText } from '@helpers/i18n/i18n-content';
import type { IsContentItem } from '@interfaces';

// Content and world-node options carry their English identifier in bindLabel, so search their translation instead.
export function selectOptionSearchText(
  option: unknown,
  bindLabel?: string,
): string {
  if (typeof option !== 'object' || option === null) {
    return ffSelectSearchTextDefault(option, bindLabel);
  }

  const record = option as Record<string, unknown>;
  if (typeof record['__type'] === 'string' && 'name' in record) {
    return contentName(record as IsContentItem);
  }
  if (typeof record['nodeName'] === 'string') {
    return nodeNameText(record['nodeName']);
  }

  return ffSelectSearchTextDefault(option, bindLabel);
}
