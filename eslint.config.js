// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const comments = require('@eslint-community/eslint-plugin-eslint-comments/configs');
const prettier = require('eslint-config-prettier');
const simpleImportSort = require('eslint-plugin-simple-import-sort');
const typescriptPaths = require('eslint-plugin-typescript-paths');
const importPlugin = require('eslint-plugin-import');
const tsParser = require('@typescript-eslint/parser');
const angularMemberOrder = require('./eslint-rules/angular-member-order');
const angularTeardown = require('./eslint-rules/angular-teardown');
const buttonFFButton = require('./eslint-rules/button-ffbutton');
const noRounded = require('./eslint-rules/no-rounded');
const noTemplateText = require('./eslint-rules/no-template-text');
const noValueAnd = require('./eslint-rules/no-value-and');
const preferOptional = require('./eslint-rules/prefer-optional');

const restrictedSyntax = [
  {
    // Typed consts stay arrows: the annotation is how they satisfy a function type.
    selector:
      ':matches(Program, ExportNamedDeclaration) > VariableDeclaration > VariableDeclarator:not([id.typeAnnotation]) > :matches(ArrowFunctionExpression, FunctionExpression)',
    message: 'Use a function declaration for module-level functions.',
  },
  {
    selector: "CallExpression[callee.property.name='mutate']",
    message: 'Use update() or set() on signals.',
  },
  {
    selector: "Decorator Property[key.name='standalone'][value.value=true]",
    message: 'Components are standalone by default.',
  },
  {
    selector:
      "UnaryExpression[operator='!'] > MemberExpression.argument[property.name='length'], UnaryExpression[operator='!'] > ChainExpression > MemberExpression[property.name='length']",
    message:
      'Compare the length explicitly: `.length === 0` (or `(x?.length ?? 0) === 0`).',
  },
  {
    // Bare as a test, or as one side of a `&&`/`||` test.
    selector:
      ":matches(IfStatement, ConditionalExpression, WhileStatement, DoWhileStatement, ForStatement) > MemberExpression.test[property.name='length'], :matches(IfStatement, ConditionalExpression, WhileStatement, DoWhileStatement, ForStatement) > ChainExpression.test > MemberExpression[property.name='length'], :matches(IfStatement, ConditionalExpression, WhileStatement, DoWhileStatement, ForStatement) > LogicalExpression.test > MemberExpression[property.name='length'], :matches(IfStatement, ConditionalExpression, WhileStatement, DoWhileStatement, ForStatement) > LogicalExpression.test > ChainExpression > MemberExpression[property.name='length'], :matches(IfStatement, ConditionalExpression, WhileStatement, DoWhileStatement, ForStatement) > LogicalExpression.test LogicalExpression > MemberExpression[property.name='length'], :matches(IfStatement, ConditionalExpression, WhileStatement, DoWhileStatement, ForStatement) > LogicalExpression.test LogicalExpression > ChainExpression > MemberExpression[property.name='length']",
    message: 'Compare the length explicitly: `.length > 0`.',
  },
];
// .claude/rules/general-ts.md: es-toolkit replacements for hand-rolled array and number helpers.
const esToolkitSyntax = [
  {
    selector:
      "CallExpression[callee.property.name=/^(sort|toSorted)$/]:not([callee.object.type='ThisExpression'])",
    message: "Use sortBy (or orderBy for descending) from 'es-toolkit/compat'.",
  },
  {
    selector:
      "CallExpression[callee.property.name='reduce'][arguments.1.value=0] > :matches(ArrowFunctionExpression, FunctionExpression) BinaryExpression[operator='+']",
    message: "Use sum or sumBy from 'es-toolkit/compat'.",
  },
  {
    selector:
      "CallExpression[callee.object.name='Math'][callee.property.name='max'] > CallExpression.arguments[callee.object.name='Math'][callee.property.name='min'], CallExpression[callee.object.name='Math'][callee.property.name='min'] > CallExpression.arguments[callee.object.name='Math'][callee.property.name='max']",
    message: "Use clamp from 'es-toolkit/compat'.",
  },
];
const noDefaultExport = {
  selector: 'ExportDefaultDeclaration',
  message: 'Use a named export.',
};

module.exports = defineConfig([
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      angular.configs.tsRecommended,
      importPlugin.flatConfigs.recommended,
    ],
    languageOptions: {
      parser: tsParser,
      parserOptions: { projectService: true, tsconfigRootDir: __dirname },
    },
    processor: angular.processInlineTemplates,
    plugins: {
      'typescript-paths': typescriptPaths,
      imports: importPlugin,
      local: {
        rules: {
          'angular-member-order': angularMemberOrder,
          'angular-teardown': angularTeardown,
          'no-value-and': noValueAnd,
          'prefer-optional': preferOptional,
        },
      },
      'simple-import-sort': simpleImportSort,
    },
    settings: {
      'import/resolver': {
        typescript: true,
        node: true,
      },
    },
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: ['app', 'ff'],
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: ['app', 'ff'],
          style: 'kebab-case',
        },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      // *Registry interfaces are empty on purpose so hosts can augment them; never autofix them to type aliases.
      '@typescript-eslint/no-empty-object-type': [
        'error',
        { allowWithName: 'Registry$' },
      ],
      '@typescript-eslint/member-ordering': 'off',
      'local/angular-member-order': 'error',
      'local/angular-teardown': 'error',
      'local/no-value-and': 'error',
      'local/prefer-optional': 'error',
      '@typescript-eslint/no-unused-vars': 'error',
      '@typescript-eslint/prefer-for-of': 'off',
      'no-underscore-dangle': 'off',
      'typescript-paths/absolute-import': ['error', { enableAlias: true }],
      eqeqeq: ['error', 'always'],
      'simple-import-sort/imports': 'error',
      'no-restricted-syntax': [
        'error',
        ...restrictedSyntax,
        noDefaultExport,
        ...esToolkitSyntax,
      ],
      '@angular-eslint/prefer-host-metadata-property': 'error',
      '@typescript-eslint/no-floating-promises': [
        'error',
        {
          // Fire-and-forget by design; callers that need the result await it.
          allowForKnownSafeCalls: [
            {
              from: 'file',
              name: ['updateGamestate', 'saveGameState'],
              path: 'src/app/helpers/state-game.ts',
            },
            {
              // In a tick, updates apply synchronously and the promise has nothing left to wait for.
              from: 'file',
              name: 'inTick',
              path: 'src/testing/gamestate.ts',
            },
            {
              from: 'package',
              name: ['navigate', 'navigateByUrl'],
              package: '@angular/router',
            },
          ],
        },
      ],
      '@typescript-eslint/no-misused-promises': 'error',
      // A default case is a deliberate catch-all; switches without one must cover every member.
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: true },
      ],
      '@typescript-eslint/no-unnecessary-type-assertion': 'error',
      '@typescript-eslint/consistent-type-exports': 'error',
      '@eslint-community/eslint-comments/require-description': 'error',
      '@eslint-community/eslint-comments/disable-enable-pair': [
        'error',
        { allowWholeFile: true },
      ],
      'no-restricted-imports': ['error', { patterns: ['..*'] }],
      // TypeScript already checks these, and they're the slowest import rules.
      'import/named': 'off',
      'import/namespace': 'off',
      'import/default': 'off',
      'import/no-named-as-default-member': 'off',
      'import/no-unresolved': 'off',
    },
  },
  {
    // Game logic stays off the Angular UI bundle (its specs run without Angular's compiler); only the core entry is allowed.
    files: ['src/app/helpers/**/*.ts', 'src/app/interfaces/**/*.ts'],
    ignores: ['src/app/helpers/engine/gamepad.ui.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@felfhenor/ui',
              message: 'Import from @felfhenor/ui/core in game logic.',
            },
          ],
          patterns: ['..*'],
        },
      ],
    },
  },
  {
    // These barrels reach gamepad.ui.ts, which loads the Angular UI bundle; specs can't load it.
    files: ['src/app/helpers/**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@felfhenor/ui',
              message: 'Import from @felfhenor/ui/core in game logic.',
            },
            {
              name: '@helpers',
              message:
                'Import the specific helper folder; this barrel loads the UI bundle.',
            },
            {
              name: '@helpers/engine',
              message:
                'Import the specific helper file; this barrel loads the UI bundle.',
            },
          ],
          patterns: ['..*'],
        },
      ],
    },
  },
  {
    // Debug pages are dev-only.
    files: ['src/app/**/*.html'],
    ignores: [
      'src/app/pages/debug/**',
      'src/app/components/panel-options-debug/**',
      'src/app/components/input-analysis/**',
    ],
    plugins: { text: { rules: { 'no-template-text': noTemplateText } } },
    rules: { 'text/no-template-text': 'error' },
  },
  {
    // scripts/build-barrels.ts writes these with plain `export *`.
    files: ['src/app/helpers/**/index.ts'],
    rules: { '@typescript-eslint/consistent-type-exports': 'off' },
  },
  {
    files: ['**/*.html'],
    extends: [
      angular.configs.templateRecommended,
      angular.configs.templateAccessibility,
    ],
    plugins: {
      local: {
        rules: { 'button-ffbutton': buttonFFButton, 'no-rounded': noRounded },
      },
    },
    rules: {
      'local/button-ffbutton': 'error',
      'local/no-rounded': 'error',
      '@angular-eslint/template/interactive-supports-focus': 'off',
      '@angular-eslint/template/click-events-have-key-events': 'off',
      '@angular-eslint/template/label-has-associated-control': 'off',
    },
  },
  {
    // `scripts/**` isn't under any of the `@helpers`/`@interfaces`/etc.
    // aliased directories, so `typescript-paths/absolute-import` has
    // nothing valid to suggest for relative imports within it - it
    // instead proposes a nonexistent path (e.g. rewriting `./types` to
    // `@helpers/scripts/simulate/types`, which doesn't resolve to any real
    // file). Disabled here since relative imports within `scripts/` have no
    // aliasable equivalent to rewrite to.
    files: ['scripts/**/*.ts'],
    rules: {
      'typescript-paths/absolute-import': 'off',
    },
  },
  comments.recommended,
  // Last, so it turns off every stylistic rule Prettier already formats.
  prettier,
]);
