// @ts-check
const LIFECYCLE_HOOKS = new Set([
  'ngOnChanges',
  'ngOnInit',
  'ngDoCheck',
  'ngAfterContentInit',
  'ngAfterContentChecked',
  'ngAfterViewInit',
  'ngAfterViewChecked',
  'ngOnDestroy',
]);

const CALL_CATEGORIES = {
  inject: 0,
  input: 1,
  model: 1,
  output: 1,
  outputFromObservable: 1,
  viewChild: 2,
  viewChildren: 2,
  contentChild: 2,
  contentChildren: 2,
  computed: 4,
  linkedSignal: 4,
  hostBinding: 4,
};

const CATEGORY_NAMES = [
  'inject()',
  'input/model/output',
  'view/content query',
  'field',
  'computed/derived',
  'constructor',
  'lifecycle hook',
  'method',
];

const FIELD = 3;
const CONSTRUCTOR = 5;
const LIFECYCLE = 6;
const METHOD = 7;
const ORDERED_DECORATORS = new Set(['Component', 'Directive']);

function unwrap(node) {
  let current = node;
  while (
    current &&
    (current.type === 'TSAsExpression' ||
      current.type === 'TSNonNullExpression' ||
      current.type === 'TSSatisfiesExpression' ||
      current.type === 'ChainExpression')
  ) {
    current = current.expression;
  }
  return current;
}

// `input.required(...)` and friends resolve to their base `input`.
function calleeName(callee) {
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' && callee.object.type === 'Identifier')
    return callee.object.name;
  return undefined;
}

// `inject(ElementRef).nativeElement` / `inject(Title).getTitle()` classify by the innermost call.
function rootCall(node) {
  let current = unwrap(node);
  while (current) {
    if (current.type === 'MemberExpression') {
      current = unwrap(current.object);
      continue;
    }
    if (current.type !== 'CallExpression') return current;
    const callee = unwrap(current.callee);
    const inner =
      callee.type === 'MemberExpression' ? unwrap(callee.object) : undefined;
    // `input.required()` stops here; only a call/member receiver is a chain to descend.
    if (inner?.type !== 'CallExpression' && inner?.type !== 'MemberExpression')
      return current;
    current = inner;
  }
  return current;
}

function fieldCategory(value) {
  const init = rootCall(value);
  if (!init) return FIELD;
  if (
    init.type === 'ArrowFunctionExpression' ||
    init.type === 'FunctionExpression'
  )
    return METHOD;
  if (init.type !== 'CallExpression') return FIELD;
  return CALL_CATEGORIES[calleeName(init.callee) ?? ''] ?? FIELD;
}

function memberCategory(member) {
  if (member.type === 'PropertyDefinition') return fieldCategory(member.value);
  if (member.type !== 'MethodDefinition') return FIELD;
  if (member.kind === 'constructor') return CONSTRUCTOR;
  const name = member.key.type === 'Identifier' ? member.key.name : '';
  return !member.static && LIFECYCLE_HOOKS.has(name) ? LIFECYCLE : METHOD;
}

function memberName(member) {
  if (member.kind === 'constructor') return 'constructor';
  return member.key?.type === 'Identifier' ? member.key.name : '<member>';
}

function isOrderedClass(node) {
  return (node.decorators ?? []).some((decorator) => {
    const expr = decorator.expression;
    const callee = expr.type === 'CallExpression' ? expr.callee : expr;
    return callee.type === 'Identifier' && ORDERED_DECORATORS.has(callee.name);
  });
}

// Each chunk carries its own-line leading comments and same-line trailing comment.
function memberChunk(sourceCode, member, prevEnd) {
  const leading = sourceCode
    .getCommentsBefore(member)
    .filter((comment) => comment.range[0] >= prevEnd)
    .filter((comment) => comment.loc.start.line > lineOf(sourceCode, prevEnd));
  const trailing = sourceCode
    .getCommentsAfter(member)
    .filter((comment) => comment.loc.start.line === member.loc.end.line);
  const start = leading[0]?.range[0] ?? member.range[0];
  const end = trailing.at(-1)?.range[1] ?? member.range[1];
  const gap = sourceCode.text.slice(prevEnd, start);
  return { start, end, blankBefore: /\n[^\S\n]*\n/.test(gap) };
}

function lineOf(sourceCode, index) {
  return sourceCode.getLocFromIndex(index).line;
}

function buildChunks(sourceCode, members, bodyStart) {
  let prevEnd = bodyStart;
  return members.map((member) => {
    const chunk = memberChunk(sourceCode, member, prevEnd);
    prevEnd = chunk.end;
    return { ...chunk, member, category: memberCategory(member) };
  });
}

// Gap text is discarded on reorder, so a comment outside every chunk would be lost.
function hasOrphanComment(sourceCode, chunks) {
  const start = chunks[0].start;
  const end = chunks.at(-1).end;
  return sourceCode
    .getAllComments()
    .filter((comment) => comment.range[0] >= start && comment.range[1] <= end)
    .some(
      (comment) =>
        !chunks.some(
          (chunk) =>
            comment.range[0] >= chunk.start && comment.range[1] <= chunk.end,
        ),
    );
}

function reorderedText(sourceCode, chunks) {
  const indent = ' '.repeat(chunks[0].member.loc.start.column);
  const sorted = [...chunks].sort((a, b) => a.category - b.category);
  return sorted
    .map((chunk, index) => {
      const text = sourceCode.text.slice(chunk.start, chunk.end);
      if (index === 0) return text;
      const blank =
        chunk.blankBefore || chunk.category !== sorted[index - 1].category;
      return `${blank ? '\n\n' : '\n'}${indent}${text}`;
    })
    .join('');
}

/** @type {import('eslint').Rule.RuleModule} */
module.exports = {
  meta: {
    type: 'layout',
    fixable: 'code',
    docs: {
      description:
        'Order Angular component/directive members: inject, input/model/output, queries, fields, computed/derived, constructor, lifecycle hooks, methods.',
    },
    messages: {
      outOfOrder: '{{name}} ({{category}}) must come before {{after}}.',
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode;
    return {
      ClassBody(body) {
        if (!isOrderedClass(body.parent) || body.body.length < 2) return;
        const chunks = buildChunks(sourceCode, body.body, body.range[0] + 1);
        const fix = hasOrphanComment(sourceCode, chunks)
          ? undefined
          : (fixer) =>
              fixer.replaceTextRange(
                [chunks[0].start, chunks.at(-1).end],
                reorderedText(sourceCode, chunks),
              );
        let highest = chunks[0];
        for (const chunk of chunks) {
          if (chunk.category >= highest.category) {
            highest = chunk;
            continue;
          }
          context.report({
            node: chunk.member,
            messageId: 'outOfOrder',
            data: {
              name: memberName(chunk.member),
              category: CATEGORY_NAMES[chunk.category],
              after: `${CATEGORY_NAMES[highest.category]} members`,
            },
            fix,
          });
        }
      },
    };
  },
};
