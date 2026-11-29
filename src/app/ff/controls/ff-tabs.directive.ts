import { Directive, input, output } from '@angular/core';

// A tab bar: each `button[ffTab]` inside marks itself active and reports clicks; supports [(ffTabsActive)].
@Directive({
  selector: '[ffTabs]',
  host: { role: 'tablist', class: 'tabs tabs-box' },
})
export class FFTabsDirective<T extends string = string> {
  public active = input<T>(undefined, { alias: 'ffTabsActive' });
  public activeChange = output<T>({ alias: 'ffTabsActiveChange' });

  public select(id: T): void {
    this.activeChange.emit(id);
  }
}
