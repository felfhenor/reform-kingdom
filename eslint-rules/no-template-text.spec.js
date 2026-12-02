import { RuleTester } from 'eslint';
import parser from '@angular-eslint/template-parser';
import { afterAll, describe, it } from 'vitest';
import rule from './no-template-text';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({ languageOptions: { parser } });

ruleTester.run('no-template-text', rule, {
  valid: [
    "<p>{{ 'menu.title' | felT }}</p>",
    '<span>{{ count() }}x</span>',
    '<span>v{{ version() }}</span>',
    '<span>({{ a }} / {{ b }})</span>',
    '<input [placeholder]="searchLabel()" />',
    '<img [alt]="name()" />',
    '<input placeholder="{{ searchLabel() }}" />',
    '<div class="flex gap-2"></div>',
  ],
  invalid: [
    { code: '<p>Settings</p>', errors: [{ messageId: 'text' }] },
    { code: '<p>Level {{ level() }}</p>', errors: [{ messageId: 'text' }] },
    {
      code: '<input placeholder="Search..." />',
      errors: [{ messageId: 'text' }],
    },
    {
      code: '<button aria-label="Close">x</button>',
      errors: [{ messageId: 'text' }],
    },
    { code: '<img alt="Portrait" />', errors: [{ messageId: 'text' }] },
    {
      code: '<input placeholder="Search {{ kind() }}" />',
      errors: [{ messageId: 'text' }],
    },
    {
      code: '<div aria-roledescription="Slider"></div>',
      errors: [{ messageId: 'text' }],
    },
  ],
});
