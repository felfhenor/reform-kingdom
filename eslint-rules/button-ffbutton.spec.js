import { RuleTester } from 'eslint';
import parser from '@angular-eslint/template-parser';
import { afterAll, describe, it } from 'vitest';
import rule from './button-ffbutton';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({ languageOptions: { parser } });

ruleTester.run('button-ffbutton', rule, {
  valid: [
    '<button ffButton="ui-click">Go</button>',
    '<button ffButton>Go</button>',
    '<button [ffButton]="feedback()">Go</button>',
    '<button disabled>Never</button>',
    '<button [disabled]="true">Never</button>',
    '<a class="btn">Link</a>',
  ],
  invalid: [
    {
      code: '<button class="btn">Go</button>',
      errors: [{ messageId: 'missingFFButton' }],
    },
    {
      code: '<button [disabled]="busy()">Go</button>',
      errors: [{ messageId: 'missingFFButton' }],
    },
    {
      code: '@if (open()) { <button (click)="close()">X</button> }',
      errors: [{ messageId: 'missingFFButton' }],
    },
  ],
});
