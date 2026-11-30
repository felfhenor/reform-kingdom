// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const typescriptPaths = require('eslint-plugin-typescript-paths');
const importPlugin = require('eslint-plugin-import');
const tsParser = require('@typescript-eslint/parser');
const angularMemberOrder = require('./eslint-rules/angular-member-order');

module.exports = defineConfig([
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
    },
    processor: angular.processInlineTemplates,
    plugins: {
      'typescript-paths': typescriptPaths,
      imports: importPlugin,
      local: { rules: { 'angular-member-order': angularMemberOrder } },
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
      '@typescript-eslint/no-unused-vars': 'error',
      '@typescript-eslint/prefer-for-of': 'off',
      semi: ['error', 'always'],
      'arrow-parens': ['off', 'always'],
      'no-underscore-dangle': 'off',
      'keyword-spacing': 'error',
      'object-curly-spacing': ['error', 'always'],
      'space-infix-ops': ['error'],
      'comma-spacing': ['error', { before: false, after: true }],
      'arrow-spacing': ['error', { before: true, after: true }],
      'space-before-blocks': ['error'],
      'typescript-paths/absolute-import': ['error', { enableAlias: true }],
      eqeqeq: ['error', 'always'],
      'no-restricted-imports': ['error', { patterns: ['..*'] }],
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
    files: ['**/*.html'],
    extends: [
      angular.configs.templateRecommended,
      angular.configs.templateAccessibility,
    ],
    rules: {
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
]);
