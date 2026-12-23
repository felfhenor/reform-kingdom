import { t } from '@helpers/i18n/i18n';
import {
  I18N_CONTENT_FIELDS,
  I18N_TYPE_FIELDS,
  i18nContentFieldText,
} from '@helpers/i18n/i18n-fields';
import { i18nPlaceholdersMatch } from '@helpers/i18n/i18n-text';
import type {
  I18nContentFields,
  I18nEnglishContentLookup,
  I18nFlatStrings,
  I18nLanguageData,
  I18nValidateResult,
} from '@interfaces';

export const I18N_PLURAL_FORM = /\.(zero|one|two|few|many|other)$/;

// Languages add plural forms English lacks (e.g. `few`), checked against its `other` form.
function i18nEnglishUiText(
  key: string,
  englishUi: I18nFlatStrings,
): string | undefined {
  if (englishUi[key] !== undefined) return englishUi[key];
  return I18N_PLURAL_FORM.test(key)
    ? englishUi[key.replace(I18N_PLURAL_FORM, '.other')]
    : undefined;
}

function i18nValidateUi(
  ui: I18nFlatStrings,
  uiSources: I18nFlatStrings,
  englishUi: I18nFlatStrings,
  result: I18nValidateResult,
): void {
  Object.entries(ui).forEach(([key, text]) => {
    const where = `ui.yml ${key}`;
    const english = i18nEnglishUiText(key, englishUi);
    if (english === undefined) {
      result.warnings.push(t('modValidation.unknownUiKey', { where }));
      return;
    }
    if (uiSources[key] !== undefined && uiSources[key] !== english) {
      result.warnings.push(t('modValidation.englishChanged', { where }));
    }
    if (!i18nPlaceholdersMatch(english, text)) {
      result.errors.push(
        t('modValidation.placeholdersDiffer', { where, braces: '{{ }}' }),
      );
    }
  });
}

function i18nValidateEntry(
  where: string,
  type: string,
  entry: Record<string, unknown>,
  fields: I18nContentFields,
  sources: I18nContentFields,
  result: I18nValidateResult,
): void {
  Object.entries(fields).forEach(([path, text]) => {
    const english = i18nContentFieldText(entry, path, type);
    const field = path.split('.').pop() ?? '';
    const isField =
      I18N_CONTENT_FIELDS.includes(field) || path === I18N_TYPE_FIELDS[type];
    if (english === undefined || !isField) {
      result.warnings.push(
        t('modValidation.notTranslatable', { where: `${where} ${path}` }),
      );
      return;
    }
    if (!i18nPlaceholdersMatch(english, text)) {
      result.errors.push(
        t('modValidation.placeholdersDiffer', {
          where: `${where} ${path}`,
          braces: '{{ }}',
        }),
      );
    }
    if (sources[path] !== undefined && sources[path] !== english) {
      result.warnings.push(
        t('modValidation.englishChanged', { where: `${where} ${path}` }),
      );
    }
  });
}

export function i18nValidate(
  language: I18nLanguageData,
  englishUi: I18nFlatStrings,
  englishContent: I18nEnglishContentLookup,
  englishNodes: string[],
): I18nValidateResult {
  const result: I18nValidateResult = { errors: [], warnings: [] };
  i18nValidateUi(language.ui, language.uiSources, englishUi, result);

  Object.entries(language.content).forEach(([type, entries]) => {
    Object.entries(entries).forEach(([name, fields]) => {
      const where = `content/${type}.yml "${name}"`;
      const entry = englishContent(type, name);
      if (!entry) {
        result.warnings.push(t('modValidation.unknownEntry', { where, type }));
        return;
      }
      const sources = language.sources[type]?.[name] ?? {};
      i18nValidateEntry(where, type, entry, fields, sources, result);
    });
  });

  Object.keys(language.nodes)
    .filter((name) => !englishNodes.includes(name))
    .forEach((name) =>
      result.warnings.push(
        t('modValidation.unknownNode', { where: `nodes.yml "${name}"` }),
      ),
    );

  return result;
}
