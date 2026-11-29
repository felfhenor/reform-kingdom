import type { PipeTransform } from '@angular/core';
import { Pipe } from '@angular/core';
import { nodeNameText } from '@helpers/i18n/i18n-content';

// Pure: the language only changes across a reload.
@Pipe({
  name: 'nodeName',
})
export class NodeNamePipe implements PipeTransform {
  transform(nodeName?: string): string {
    return nodeName ? nodeNameText(nodeName) : '';
  }
}
