import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// A section inside a page or modal: a titled card one step off the page background.
@Component({
  selector: 'ff-card-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card shadow-sm' },
  template: `
    <div class="card-body p-3 gap-2" [class]="bodyClass()">
      <!-- Only the title is the heading, so action buttons aren't read as part of its name. -->
      <div
        class="type-section-title justify-between [&:has(>[role=heading]:empty:only-child)]:hidden"
      >
        <div role="heading" aria-level="2" class="flex items-center gap-2">
          <ng-content select="[title]" />
        </div>
        <ng-content select="[actions]" />
      </div>
      <ng-content />
    </div>
  `,
})
export class FFCardSectionComponent {
  // Extra layout for the body, e.g. "flex-1 min-h-0 flex flex-col" for a section that scrolls.
  public bodyClass = input<string>('');
}
