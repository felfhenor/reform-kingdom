import type { PipeTransform } from '@angular/core';
import { Pipe } from '@angular/core';
import { contentShorthand } from '@helpers/i18n/i18n-content';
import type { JobContent } from '@interfaces';

// Pure: the language only changes across a reload.
@Pipe({
  name: 'contentShorthand',
})
export class ContentShorthandPipe implements PipeTransform {
  transform(job?: JobContent): string {
    return job ? contentShorthand(job) : '';
  }
}
