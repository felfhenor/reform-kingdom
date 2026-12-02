// @ts-check
// The design has square corners everywhere; Tailwind and daisyUI radius classes would bring them back.

// Angular's BindingType.Class, for [class.rounded-lg].
const CLASS_BINDING = 2;
const QUOTED = /'([^']*)'|"([^"]*)"/g;

// Drops variants (`md:`, `[&>*]:`, `group-hover/item:`) and the `!` important modifier on either side.
/** @param {string} token */
function isRounded(token) {
  const base = token.slice(token.lastIndexOf(':') + 1).replace(/^!|!$/g, '');
  return /^rounded(-|$)/.test(base) && !base.endsWith('-none');
}

// Static text of `class="a {{ x }}"` plus string literals in it or in `[class]="cond ? 'a' : 'b'"`.
/** @param {any} input */
function boundClassText(input) {
  const source = input.value?.source ?? '';
  const literals = [...source.matchAll(QUOTED)].map((m) => m[1] ?? m[2]);
  const isInterpolation =
    input.value?.ast?.constructor?.name === 'Interpolation';
  const text = isInterpolation ? source.replace(/\{\{[\s\S]*?\}\}/g, ' ') : '';
  return [text, ...literals].join(' ');
}

/** @param {any} node */
function classTokens(node) {
  const statics = (node.attributes ?? [])
    .filter((/** @type {any} */ a) => a.name === 'class')
    .map((/** @type {any} */ a) => a.value);
  const inputs = node.inputs ?? [];
  const bound = inputs
    .filter((/** @type {any} */ i) => i.name === 'class')
    .map(boundClassText);
  const toggled = inputs
    .filter((/** @type {any} */ i) => i.__originalType === CLASS_BINDING)
    .map((/** @type {any} */ i) => i.name);
  return [...statics, ...bound, ...toggled].join(' ').split(/\s+/);
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow rounded corner classes' },
    schema: [],
    messages: {
      rounded: '"{{name}}" rounds corners. We keep every corner square.',
    },
  },
  create(context) {
    const services = /** @type {any} */ (context.sourceCode.parserServices);
    return {
      /** @param {any} node */
      Element(node) {
        const name = classTokens(node).find(isRounded);
        if (!name) return;
        context.report({
          loc: services.convertNodeSourceSpanToLoc(node.startSourceSpan),
          messageId: 'rounded',
          data: { name },
        });
      },
    };
  },
};
