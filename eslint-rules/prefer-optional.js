// @ts-check
// `name?: T` says "may be missing" in one place; `name: T | undefined` makes every caller spell out undefined.

/** @param {any} annotation */
function allowsUndefined(annotation) {
  const type = annotation?.typeAnnotation;
  return (
    type?.type === 'TSUnionType' &&
    type.types.some((/** @type {any} */ t) => t.type === 'TSUndefinedKeyword')
  );
}

// A parameter can only become optional when every one after it already is.
/** @param {any[]} params @param {number} index */
function restAreOptional(params, index) {
  return params
    .slice(index + 1)
    .every(
      (p) =>
        p.optional ||
        p.type === 'AssignmentPattern' ||
        p.type === 'RestElement',
    );
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'suggestion',
    fixable: 'code',
    docs: {
      description: 'Prefer `?` over `| undefined` on properties and parameters',
    },
    schema: [],
    messages: {
      optional:
        '`{{name}}` takes `| undefined`. Mark it optional with `?` instead.',
    },
  },
  create(context) {
    const source = context.sourceCode;
    // Cuts `| undefined` (or `undefined |`) out of the original text, so parentheses on the other members stay.
    /** @param {any} union */
    const undefinedRange = (union) => {
      const member = union.types.find(
        (/** @type {any} */ t) => t.type === 'TSUndefinedKeyword',
      );
      const before = source.getTokenBefore(member);
      if (before?.value === '|' && before.range[0] >= union.range[0])
        return [source.getTokenBefore(before).range[1], member.range[1]];
      const after = source.getTokenAfter(member);
      return [member.range[0], source.getTokenAfter(after).range[0]];
    };
    // `name: A | undefined` becomes `name?: A`; nameEnd is where the `?` goes.
    /** @param {any} union @param {number} nameEnd */
    const fix = (union, nameEnd) => (/** @type {any} */ fixer) => [
      fixer.insertTextAfterRange([nameEnd, nameEnd], '?'),
      fixer.removeRange(undefinedRange(union)),
    ];
    /** @param {any} node @param {string} name @param {any} annotation @param {number} nameEnd */
    const report = (node, name, annotation, nameEnd) =>
      context.report({
        node,
        messageId: 'optional',
        data: { name },
        fix: fix(annotation.typeAnnotation, nameEnd),
      });
    /** @param {any} node */
    const checkProperty = (node) => {
      if (
        !node.optional &&
        !node.definite &&
        !node.computed &&
        allowsUndefined(node.typeAnnotation)
      )
        report(
          node,
          node.key?.name ?? 'property',
          node.typeAnnotation,
          node.key.range[1],
        );
    };
    /** @param {any} node */
    const checkParams = (node) =>
      node.params.forEach(
        (/** @type {any} */ param, /** @type {number} */ i) => {
          if (
            param.type === 'Identifier' &&
            param.name !== 'this' &&
            !param.optional &&
            allowsUndefined(param.typeAnnotation) &&
            restAreOptional(node.params, i)
          )
            report(
              param,
              param.name,
              param.typeAnnotation,
              param.range[0] + param.name.length,
            );
        },
      );
    return {
      TSPropertySignature: checkProperty,
      PropertyDefinition: checkProperty,
      FunctionDeclaration: checkParams,
      FunctionExpression: checkParams,
      ArrowFunctionExpression: checkParams,
      TSDeclareFunction: checkParams,
      TSMethodSignature: checkParams,
    };
  },
};
