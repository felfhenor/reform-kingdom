// @ts-check
// Player-facing words go through translation; text written straight into a template can't be translated.

// Two letters or more: a lone `x` (3x) or `v` (v1.2) is a symbol, not a word.
const WORDS = /\p{L}{2,}/u;
// Attributes a player reads or a screen reader speaks.
const SPOKEN = new Set([
  'placeholder',
  'title',
  'alt',
  'aria-label',
  'aria-placeholder',
  'aria-description',
  'aria-roledescription',
  'aria-valuetext',
]);

/** @param {string} source */
function aroundInterpolations(source) {
  return source.replace(/\{\{[\s\S]*?\}\}/g, ' ');
}

/** @param {any} input */
function isInterpolated(input) {
  return input.value?.ast?.constructor?.name === 'Interpolation';
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow untranslated text in templates' },
    schema: [],
    messages: {
      text: '"{{text}}" is written into the template. Show it through translation instead.',
    },
  },
  create(context) {
    const services = /** @type {any} */ (context.sourceCode.parserServices);
    /** @param {any} node @param {string} text */
    const report = (node, text) =>
      context.report({
        loc: services.convertNodeSourceSpanToLoc(node.sourceSpan),
        messageId: 'text',
        data: { text: text.trim().slice(0, 40) },
      });
    return {
      /** @param {any} node */
      Text(node) {
        if (WORDS.test(node.value)) report(node, node.value);
      },
      // `Hi {{ name }}`: the words around an interpolation.
      /** @param {any} node */
      BoundText(node) {
        const around = aroundInterpolations(node.value?.source ?? '');
        if (WORDS.test(around)) report(node, around);
      },
      /** @param {any} node */
      Element(node) {
        for (const attr of node.attributes ?? [])
          if (SPOKEN.has(attr.name) && WORDS.test(attr.value))
            report(attr, attr.value);
        // `placeholder="Search {{ kind }}"` becomes a bound input.
        for (const input of node.inputs ?? []) {
          if (!SPOKEN.has(input.name) || !isInterpolated(input)) continue;
          const around = aroundInterpolations(input.value.source ?? '');
          if (WORDS.test(around)) report(input, around);
        }
      },
    };
  },
};
