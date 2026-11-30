import { i18nLocale } from '@helpers/i18n/i18n';
import type { I18nDateStyle } from '@interfaces';

// Angular's date pipe only knows en-US; Intl covers any locale a mod adds.
export function i18nDate(timestamp: number, style: I18nDateStyle): string {
  return new Intl.DateTimeFormat(i18nLocale(), {
    dateStyle: 'medium',
    timeStyle: style === 'dateTime' ? 'medium' : undefined,
  }).format(timestamp);
}
