import { RuleTester } from 'eslint';
import parser from '@angular-eslint/template-parser';
import { afterAll, describe, it } from 'vitest';
import rule from './no-rounded';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({ languageOptions: { parser } });

ruleTester.run('no-rounded', rule, {
  valid: [
    '<div class="rounded-none border">Square</div>',
    '<div class="md:rounded-t-none">Square</div>',
    '<div class="grounded">Not a radius</div>',
    '<div [class.rounded-none]="square()">Square</div>',
    '<div class="p-2 {{ extra() }}">Interpolated</div>',
    `<div [class]="rounded ? 'border' : ''">Variable named rounded</div>`,
    '<div class="rounded-none! md:rounded-t-none">Square</div>',
  ],
  invalid: [
    {
      code: '<div class="rounded">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: '<div class="p-2 rounded-lg">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: '<div class="md:rounded-t-xl">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: '<div class="rounded-[4px]">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: '<div [class.rounded-box]="open()">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: '<div class="rounded-lg!">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: '<div class="!rounded-lg">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: '<div class="rounded-(--r)">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: '<div class="[&>*]:rounded-lg">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: '<div class="group-hover/item:rounded-lg">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: '<div class="rounded-lg {{ x }}">Round</div>',
      errors: [{ messageId: 'rounded' }],
    },
    {
      code: `<div [class]="open() ? 'rounded-lg' : ''">Round</div>`,
      errors: [{ messageId: 'rounded' }],
    },
  ],
});
