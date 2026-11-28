import { RuleTester } from 'eslint';
import parser from '@typescript-eslint/parser';
import { afterAll, describe, it } from 'vitest';
import rule from './angular-member-order';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({ languageOptions: { parser } });

ruleTester.run('angular-member-order', rule, {
  valid: [
    `@Component({})
class A {
  private a = inject(A);
  public b = input.required<string>();
  public c = output<void>();
  public d = viewChild('d');
  public e = signal(0);
  public f = format;
  public g = computed(() => this.e());
  constructor() {}
  ngOnInit() {}
  public h() {}
  private i = () => {};
}`,
    `class Plain {
  public a = computed(() => 1);
  private b = inject(B);
}`,
  ],
  invalid: [
    {
      code: `@Component({})
class A {
  public a = input(1);
  private b = inject(B).foo.bar();
  private c = inject(C)?.foo;
}`,
      output: `@Component({})
class A {
  private b = inject(B).foo.bar();
  private c = inject(C)?.foo;

  public a = input(1);
}`,
      errors: [{ messageId: 'outOfOrder' }, { messageId: 'outOfOrder' }],
    },
    {
      code: `@Component({})
class A {
  public foo() {}; // why foo
  private x = inject(X);
}`,
      output: null,
      errors: [{ messageId: 'outOfOrder' }],
    },
    {
      code: `@Directive({})
class A {
  public a = input<number>();
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private title = inject(Title).getTitle();
}`,
      output: `@Directive({})
class A {
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private title = inject(Title).getTitle();

  public a = input<number>();
}`,
      errors: [{ messageId: 'outOfOrder' }, { messageId: 'outOfOrder' }],
    },
    {
      code: `@Directive({})
class A {
  public a = computed(() => 1);
  private b = inject(B);
}`,
      output: `@Directive({})
class A {
  private b = inject(B);

  public a = computed(() => 1);
}`,
      errors: [{ messageId: 'outOfOrder' }],
    },
    {
      code: `@Component({})
class A {
  public foo() {}

  // why b exists
  public b = signal(0); // trailing
  public a = inject(A);
}`,
      output: `@Component({})
class A {
  public a = inject(A);

  // why b exists
  public b = signal(0); // trailing

  public foo() {}
}`,
      errors: [{ messageId: 'outOfOrder' }, { messageId: 'outOfOrder' }],
    },
  ],
});
