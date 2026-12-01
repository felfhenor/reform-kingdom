import type { Signal } from '@angular/core';
import { computed } from '@angular/core';
import { allContentById, contentBaseEntries } from '@helpers/content/content';
import { i18nContentFields } from '@helpers/i18n/i18n-fields';
import type { I18nLanguageData, I18nStaleFields } from '@interfaces';

// Fields whose English a mod changed, with the new English: a translation of the old English describes text that's gone.
export const i18nStaleFields: Signal<I18nStaleFields> = computed(() => {
  const live = allContentById();
  const stale: I18nStaleFields = {};
  for (const base of contentBaseEntries()) {
    const now = live.get(base.id);
    // Unpatched entries keep their base object, so only patched ones are compared.
    if (!now || now === base) continue;
    const before = i18nContentFields(base, base.__type);
    const after = i18nContentFields(now, now.__type);
    for (const path of Object.keys(before)) {
      if (after[path] === before[path]) continue;
      ((stale[base.__type] ??= {})[base.name] ??= {})[path] = after[path] ?? '';
    }
  }
  return stale;
});

// The layer without its lines for stale fields, unless a line was translated from the new English already.
export function i18nStaleDrop(
  layer: I18nLanguageData,
  stale: I18nStaleFields,
): I18nLanguageData {
  let content = layer.content;
  for (const [type, names] of Object.entries(stale))
    for (const [name, paths] of Object.entries(names)) {
      const fields = content[type]?.[name];
      const sources = layer.sources[type]?.[name];
      const drop = Object.entries(paths)
        .filter(([path]) => !!fields && path in fields)
        .filter(([path, english]) => sources?.[path] !== english)
        .map(([path]) => path);
      if (!fields || drop.length === 0) continue;
      const kept = { ...fields };
      drop.forEach((path) => delete kept[path]);
      content = { ...content, [type]: { ...content[type], [name]: kept } };
    }
  return content === layer.content ? layer : { ...layer, content };
}
