// Minor versions are <h1> and patch versions <h2>, so a split before either yields one chunk per version.
export function changelogSplitSections(html: string): string[] {
  return html
    .split(/(?=<h[12][\s>])/)
    .map((section) => section.trim())
    .filter((section) => section.length > 0);
}
