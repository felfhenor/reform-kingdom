import type { PipeTransform } from '@angular/core';
import { Pipe } from '@angular/core';
import { i18nDate } from '@helpers/i18n/i18n.ui';
import type { I18nDateStyle } from '@interfaces';

// Pure: the language only changes across a reload.
@Pipe({
  name: 'i18nDate',
})
export class I18nDatePipe implements PipeTransform {
  transform(timestamp: number, style: I18nDateStyle = 'date'): string {
    return i18nDate(timestamp, style);
  }
}
