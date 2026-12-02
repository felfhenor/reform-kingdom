import { RuleTester } from 'eslint';
import parser from '@typescript-eslint/parser';
import { afterAll, describe, it } from 'vitest';
import rule from './prefer-optional';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({ languageOptions: { parser } });

ruleTester.run('prefer-optional', rule, {
  valid: [
    'interface A { name?: string }',
    'function f(a: string | undefined, b: number) {}',
    'function f(): string | undefined { return undefined; }',
    'let x: string | undefined;',
    'class A { x!: string | undefined; }',
    'function f(this: Window | undefined) {}',
    'type A = { [key: string]: number | undefined }',
  ],
  invalid: [
    {
      code: 'interface A { cb: (() => void) | string | undefined }',
      output: 'interface A { cb?: (() => void) | string }',
      errors: [{ messageId: 'optional' }],
    },
    {
      code: 'interface A { x: undefined | (new () => B) }',
      output: 'interface A { x?: (new () => B) }',
      errors: [{ messageId: 'optional' }],
    },
    {
      code: 'interface A { name: string | undefined }',
      output: 'interface A { name?: string }',
      errors: [{ messageId: 'optional' }],
    },
    {
      code: 'class A { private timer: number | null | undefined; }',
      output: 'class A { private timer?: number | null; }',
      errors: [{ messageId: 'optional' }],
    },
    {
      code: 'function f(a: string, b: number | undefined, c?: string) {}',
      output: 'function f(a: string, b?: number, c?: string) {}',
      errors: [{ messageId: 'optional' }],
    },
  ],
});
