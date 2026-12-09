import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FFAtlasImageComponent, FFSlotIconBlankComponent } from '@felfhenor/ui';
import type { WorkerRecipeOption } from '@interfaces';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-option-worker-recipe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-center justify-between gap-2 w-full min-w-0' },
  imports: [
    DecimalPipe,
    FFAtlasImageComponent,
    FFSlotIconBlankComponent,
    TPipe,
  ],
  templateUrl: './option-worker-recipe.component.html',
})
export class OptionWorkerRecipeComponent {
  public option = input.required<WorkerRecipeOption>();
  public label = input(false);
}
