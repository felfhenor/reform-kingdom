// @ts-check
// `&&` only makes real booleans; as a value it leaks `0`, `''` or `undefined` where a ternary says what's meant.
const ts = require('typescript');

const TESTED = new Set([
  'IfStatement',
  'WhileStatement',
  'DoWhileStatement',
  'ForStatement',
  'ConditionalExpression',
]);

// Inside an if/while/for/ternary test, under `!`, or in `Boolean(...)`, the result is only read as true or false.
/** @param {any} node */
function isCondition(node) {
  let at = node;
  while (at.parent?.type === 'LogicalExpression') at = at.parent;
  const parent = at.parent;
  if (parent?.type === 'UnaryExpression' && parent.operator === '!')
    return true;
  if (parent?.type === 'CallExpression' && parent.callee.name === 'Boolean')
    return true;
  return TESTED.has(parent?.type) && parent.test === at;
}

// `any` says nothing either way, and a type parameter counts by its constraint (`T extends boolean`).
/** @param {import('typescript').TypeChecker} checker @param {import('typescript').Type} type */
function isBoolean(checker, type) {
  const resolved = checker.getBaseConstraintOfType(type) ?? type;
  if (resolved.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return true;
  const parts = resolved.isUnion() ? resolved.types : [resolved];
  return parts.every((part) => (part.flags & ts.TypeFlags.BooleanLike) !== 0);
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow && producing a non-boolean value' },
    schema: [],
    messages: {
      valueAnd:
        '`&&` produces a value here. Use a ternary for values, or `!!x &&` / an explicit comparison for booleans.',
    },
  },
  create(context) {
    const services = /** @type {any} */ (context.sourceCode.parserServices);
    if (!services?.program) return {};
    const checker = services.program.getTypeChecker();
    return {
      /** @param {any} node */
      "LogicalExpression[operator='&&']"(node) {
        if (
          node.parent?.type === 'LogicalExpression' &&
          node.parent.operator === '&&'
        )
          return;
        if (isCondition(node)) return;
        const type = checker.getTypeAtLocation(
          services.esTreeNodeToTSNodeMap.get(node),
        );
        if (!isBoolean(checker, type))
          context.report({ node, messageId: 'valueAnd' });
      },
    };
  },
};
