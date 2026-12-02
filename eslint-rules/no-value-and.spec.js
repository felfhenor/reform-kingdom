import { RuleTester } from 'eslint';
import parser from '@typescript-eslint/parser';
import { afterAll, describe, it } from 'vitest';
import rule from './no-value-and';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parser,
    parserOptions: {
      projectService: { allowDefaultProject: ['*.ts'] },
      tsconfigRootDir: import.meta.dirname,
    },
  },
});

ruleTester.run('no-value-and', rule, {
  valid: [
    {
      code: 'declare const a: string; const c = Boolean(a && a.length);',
      filename: 'a.ts',
    },
    {
      code: 'function f<T extends boolean>(a: T, b: T) { return a && b; }',
      filename: 'a.ts',
    },
    { code: 'declare const a: any; const c = a && a.b;', filename: 'a.ts' },
    {
      code: 'declare const a: string; if (a && a.length > 1) {}',
      filename: 'a.ts',
    },
    {
      code: 'declare const a: boolean, b: boolean; const c = a && b;',
      filename: 'a.ts',
    },
    {
      code: 'declare const a: string; const c = !!a && a.length > 1;',
      filename: 'a.ts',
    },
    {
      code: 'declare const a: string; const c = a && a.length > 1 ? 1 : 2;',
      filename: 'a.ts',
    },
    {
      code: 'declare const a: string; const c = !(a && a.length);',
      filename: 'a.ts',
    },
  ],
  invalid: [
    {
      code: 'declare const a: string; const c = a && a.length;',
      filename: 'a.ts',
      errors: [{ messageId: 'valueAnd' }],
    },
    {
      code: 'declare const o: { x?: { y: number } }; const c = o.x && { ...o.x };',
      filename: 'a.ts',
      errors: [{ messageId: 'valueAnd' }],
    },
    {
      code: 'declare const xs: { ok?: boolean }[]; xs.filter((x) => x.ok && true);',
      filename: 'a.ts',
      errors: [{ messageId: 'valueAnd' }],
    },
  ],
});
