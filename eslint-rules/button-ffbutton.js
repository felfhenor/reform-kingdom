// @ts-check
// Every <button> gets ffButton so it shares the click sound and feedback; one that is always disabled never fires either.

/** @param {any} node @param {string} name */
const hasAttribute = (node, name) =>
  (node.attributes ?? []).some((/** @type {any} */ a) => a.name === name) ||
  (node.inputs ?? []).some((/** @type {any} */ i) => i.name === name);

/** @param {any} node */
const alwaysDisabled = (node) =>
  (node.attributes ?? []).some(
    (/** @type {any} */ a) => a.name === 'disabled',
  ) ||
  (node.inputs ?? []).some(
    (/** @type {any} */ i) =>
      i.name === 'disabled' && i.value?.ast?.value === true,
  );

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require ffButton on every <button> that can be clicked',
    },
    schema: [],
    messages: {
      missingFFButton:
        'This <button> has no ffButton. Add ffButton="ui-click" (or "ui-error"/"ui-success").',
    },
  },
  create(context) {
    return {
      /** @param {any} node */
      Element(node) {
        if (node.name !== 'button') return;
        if (hasAttribute(node, 'ffButton') || alwaysDisabled(node)) return;
        const services = /** @type {any} */ (context.sourceCode.parserServices);
        context.report({
          loc: services.convertNodeSourceSpanToLoc(node.startSourceSpan),
          messageId: 'missingFFButton',
        });
      },
    };
  },
};
