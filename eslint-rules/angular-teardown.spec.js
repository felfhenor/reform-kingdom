import { RuleTester } from 'eslint';
import parser from '@typescript-eslint/parser';
import { afterAll, describe, it } from 'vitest';
import rule from './angular-teardown';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({ languageOptions: { parser } });

ruleTester.run('angular-teardown', rule, {
  valid: [
    `@Component({})
class A {
  constructor() {
    const el = inject(ElementRef).nativeElement;
    el.addEventListener('click', f);
    inject(DestroyRef).onDestroy(() => el.removeEventListener('click', f));
  }
}`,
    `@Directive({})
class C {
  constructor() {
    effect((onCleanup) => {
      const id = setInterval(tick, 100);
      onCleanup(() => clearInterval(id));
    });
  }
}`,
    `@Component({})
class D implements OnDestroy {
  private id = setInterval(tick, 100);
  ngOnDestroy() { clearInterval(this.id); }
}`,
    `@Component({})
class Aborted {
  private listeners = new AbortController();
  constructor() {
    window.addEventListener('resize', f, { signal: this.listeners.signal });
  }
  close() { this.listeners.abort(); }
}`,
    `@Injectable()
class Later {
  private destroyRef = inject(DestroyRef);
  init() {
    source$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(f);
  }
}`,
    `class NotAngular {
  start() { window.addEventListener('resize', f); }
}`,
  ],
  invalid: [
    {
      code: `@Injectable()
class Loop {
  private destroyRef = inject(DestroyRef);
  backup() { this.destroyRef.onDestroy(save); }
  run() { interval(100).subscribe(tick); }
}`,
      errors: [{ messageId: 'noTeardown', data: { what: 'subscribe' } }],
    },
    {
      code: `@Component({})
class Mixed {
  constructor() {
    window.addEventListener('resize', f);
    window.removeEventListener('blur', g);
    setInterval(tick, 100);
  }
}`,
      errors: [{ messageId: 'noTeardown', data: { what: 'setInterval' } }],
    },
    {
      code: `@Component({})
class A {
  constructor() { document.addEventListener('keydown', f); }
}`,
      errors: [{ messageId: 'noTeardown', data: { what: 'addEventListener' } }],
    },
    {
      code: `@Directive({})
class C {
  private observer = new ResizeObserver(f);
  private id = window.setInterval(tick, 100);
}`,
      errors: [
        { messageId: 'noTeardown', data: { what: 'ResizeObserver' } },
        { messageId: 'noTeardown', data: { what: 'setInterval' } },
      ],
    },
  ],
});
