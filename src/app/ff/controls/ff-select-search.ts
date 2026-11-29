// Matches ng-select's own default, which ignores accents and case.
function ffSearchFold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

export function ffSelectSearchMatches(term: string, text: string): boolean {
  return ffSearchFold(text).includes(ffSearchFold(term));
}
