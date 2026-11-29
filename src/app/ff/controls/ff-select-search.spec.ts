import { ffSelectSearchMatches } from '@ff/controls/ff-select-search';
import { describe, expect, it } from 'vitest';

describe('ffSelectSearchMatches', () => {
  it('matches a substring ignoring case', () => {
    expect(ffSelectSearchMatches('ORD', 'Iron Sword')).toBe(true);
  });

  it('ignores accents on either side', () => {
    expect(ffSelectSearchMatches('epee', 'Épée')).toBe(true);
    expect(ffSelectSearchMatches('épée', 'Epee')).toBe(true);
  });

  it('rejects text that does not contain the term', () => {
    expect(ffSelectSearchMatches('axe', 'Iron Sword')).toBe(false);
  });

  it('matches everything on an empty term', () => {
    expect(ffSelectSearchMatches('', 'Iron Sword')).toBe(true);
  });
});
