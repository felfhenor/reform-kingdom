import { i18nContentFields } from '@helpers/i18n/i18n-fields';
import { describe, expect, it } from 'vitest';

describe('i18nContentFields', () => {
  it('lists a family only for skills', () => {
    const entry = { name: 'Cure II', family: 'Cure' };

    expect(i18nContentFields(entry, 'skill')).toEqual({
      name: 'Cure II',
      family: 'Cure',
    });
    expect(i18nContentFields(entry, 'affix')).toEqual({ name: 'Cure II' });
  });
});
