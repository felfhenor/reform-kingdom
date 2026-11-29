import type { PipeTransform } from '@angular/core';
import { inject, Pipe } from '@angular/core';
import { FF_TRANSLATE } from '@ff/input/ff-tokens';
import type { FFI18nKey, FFI18nParams } from '@ff/interfaces/ff-input';

// Pure: the language only changes across a reload.
@Pipe({
  name: 'ffT',
})
export class FFTranslatePipe implements PipeTransform {
  private readonly translate = inject(FF_TRANSLATE);

  transform(key: FFI18nKey, params?: FFI18nParams): string {
    return this.translate(key, params);
  }
}
