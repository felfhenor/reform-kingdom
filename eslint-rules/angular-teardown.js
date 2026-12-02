// @ts-check
// A listener, interval, subscription or observer an Angular class starts must stop when the class is destroyed.

const ANGULAR = new Set(['Component', 'Directive', 'Injectable', 'Pipe']);
const STARTS = new Set(['addEventListener', 'subscribe', 'setInterval']);
const OBSERVERS = new Set([
  'MutationObserver',
  'ResizeObserver',
  'IntersectionObserver',
]);
// Registering destroy-time teardown, checked within the member that starts the resource.
const DESTROY_HOOK = /\b(DestroyRef|destroyRef|takeUntilDestroyed|onDestroy)\b/;
// Stopping a resource directly, anywhere in the class (ngOnDestroy, a returned remover, an aborted signal).
/** @type {Record<string, string[]>} */
const STOPS = {
  addEventListener: ['removeEventListener', 'abort'],
  subscribe: ['unsubscribe'],
  setInterval: ['clearInterval'],
  MutationObserver: ['disconnect'],
  ResizeObserver: ['disconnect'],
  IntersectionObserver: ['disconnect'],
};

/** @param {any} node */
function isAngularClass(node) {
  return (node.decorators ?? []).some((/** @type {any} */ d) =>
    ANGULAR.has(d.expression?.callee?.name),
  );
}

/** @param {any} call */
function startedName(call) {
  const callee = call.callee;
  const name =
    callee.type === 'MemberExpression' ? callee.property?.name : callee.name;
  return STARTS.has(name) ? name : undefined;
}

// An effect's onCleanup pairs whatever its callback starts.
/** @param {any} node */
function insideOnCleanup(node) {
  for (let at = node.parent; at; at = at.parent) {
    const params = at.params ?? [];
    if (params.some((/** @type {any} */ p) => p.name === 'onCleanup'))
      return true;
  }
  return false;
}

// The method, constructor or field of the class that holds the node.
/** @param {any} node */
function classMember(node) {
  for (let at = node; at; at = at.parent)
    if (at.parent?.type === 'ClassBody') return at;
  return undefined;
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require Angular classes that start listeners, intervals, subscriptions or observers to tear them down',
    },
    schema: [],
    messages: {
      noTeardown:
        '{{what}} runs past this class unless it is stopped. Pair it with DestroyRef.onDestroy, takeUntilDestroyed or an effect onCleanup.',
    },
  },
  create(context) {
    /** @typedef {{ names: Set<string>, starts: { node: any, what: string }[] }} ClassScope */
    /** @type {(ClassScope | undefined)[]} */
    const stack = [];
    const top = () => stack[stack.length - 1];
    /** @param {any} node @param {string | undefined} what */
    const track = (node, what) => {
      const cls = top();
      if (cls && what && !insideOnCleanup(node))
        cls.starts.push({ node, what });
    };
    /** @param {ClassScope} cls @param {{ node: any, what: string }} start */
    const isPaired = (cls, { node, what }) => {
      if (STOPS[what].some((stop) => cls.names.has(stop))) return true;
      const member = classMember(node);
      return !!member && DESTROY_HOOK.test(context.sourceCode.getText(member));
    };
    return {
      /** @param {any} node */
      ClassDeclaration(node) {
        stack.push(
          isAngularClass(node) ? { names: new Set(), starts: [] } : undefined,
        );
      },
      'ClassDeclaration:exit'() {
        const cls = stack.pop();
        if (!cls) return;
        for (const start of cls.starts)
          if (!isPaired(cls, start))
            context.report({
              node: start.node,
              messageId: 'noTeardown',
              data: { what: start.what },
            });
      },
      /** @param {any} node */
      Identifier(node) {
        top()?.names.add(node.name);
      },
      /** @param {any} node */
      CallExpression(node) {
        track(node, startedName(node));
      },
      /** @param {any} node */
      NewExpression(node) {
        const name = node.callee?.name;
        track(node, OBSERVERS.has(name) ? name : undefined);
      },
    };
  },
};
