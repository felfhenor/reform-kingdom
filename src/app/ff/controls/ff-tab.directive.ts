import { computed, Directive, inject, input } from '@angular/core';
import { FFTabsDirective } from '@ff/controls/ff-tabs.directive';

@Directive({
  selector: 'button[ffTab]',
  host: {
    role: 'tab',
    type: 'button',
    class: 'tab',
    '[class.tab-active]': 'isActive()',
    '[attr.aria-selected]': 'isActive()',
    '(click)': 'tabs.select(ffTab())',
  },
})
export class FFTabDirective {
  protected readonly tabs = inject(FFTabsDirective);

  public ffTab = input.required<string>();

  protected isActive = computed(() => this.tabs.active() === this.ffTab());
}
