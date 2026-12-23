import type { FFI18nParams } from '@felfhenor/ui/core';

export type I18nParams = FFI18nParams;

// Rendered on read, for text made before the player's language is applied.
export type I18nLazyText = () => string;

export type I18nListType = 'and' | 'or';

export type I18nDateStyle = 'date' | 'dateTime';

export type I18nEnumGroup =
  | 'rarity'
  | 'element'
  | 'elementCombination'
  | 'equipmentType'
  | 'equipmentSlot'
  | 'lootSource'
  | 'riskLevel'
  | 'skillTreeNodeKind'
  | 'skillTreeRow'
  | 'skillTechniqueKind'
  | 'adventureLogKind'
  | 'desktopNotificationKind'
  | 'monsterType'
  | 'affixPosition'
  | 'remembranceCategory'
  | 'rewardKind';

export type I18nFlatStrings = Record<string, string>;

// Keyed by content type, then English name, then field path (e.g. `techniques.0.combatMessage`).
export type I18nContentFields = Record<string, string>;
export type I18nContentTranslations = Record<
  string,
  Record<string, I18nContentFields>
>;

export type I18nLanguageInfo = {
  locale: string;
  languageName: string;
};

// Per content type and English name, the field paths a mod changed and their new English.
export type I18nStaleFields = Record<
  string,
  Record<string, Record<string, string>>
>;

export type I18nLanguageData = I18nLanguageInfo & {
  ui: I18nFlatStrings;
  content: I18nContentTranslations;
  nodes: I18nFlatStrings;
  // The English each line was translated from, so a changed English line can be flagged.
  sources: I18nContentTranslations;
  uiSources: I18nFlatStrings;
};

export type I18nParseResult = {
  language?: I18nLanguageData;
  errors: I18nLazyText[];
};

export type I18nValidateResult = {
  errors: string[];
  warnings: string[];
};

export type I18nEnglishContentLookup = (
  type: string,
  name: string,
) => Record<string, unknown> | undefined;

export type LanguageChoice =
  | { source: 'base'; locale: string }
  | { source: 'mod'; modId: string; locale: string };

export type I18nEnglishSnapshot = {
  ui: I18nFlatStrings;
  content: Record<string, Record<string, I18nContentFields>>;
  nodes: string[];
};

// One translatable line; `entry` is the content name for content files.
export type I18nCoverageLine = {
  file: string;
  entry?: string;
  key: string;
  english: string;
  previousEnglish?: string;
};

export type I18nCoverageFile = {
  total: number;
  covered: number;
  // Lines with an outdated `_en` and no text of their own, usually because the text matched `_en` and was dropped.
  sourceOnly: number;
};

export type I18nCoverageReport = I18nLanguageInfo & {
  total: number;
  files: Record<string, I18nCoverageFile>;
  missing: I18nCoverageLine[];
  unchanged: I18nCoverageLine[];
  outdated: I18nCoverageLine[];
  problems: string[];
};

export type I18nCoverageCheck = {
  report?: I18nCoverageReport;
  errors: string[];
};

export type I18nPatchFiles = Record<string, Record<string, unknown>>;
