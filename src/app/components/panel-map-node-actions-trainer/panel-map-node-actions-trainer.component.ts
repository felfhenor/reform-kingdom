import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { FFButtonComponent } from '@felfhenor/ui';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-panel-map-node-actions-trainer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, FFButtonComponent],
  template: `
    <button
      type="button"
      class="btn btn-block btn-sm btn-primary"
      (click)="visit.emit()"
      ffButton="ui-click"
      ffPadAction="context"
      [ffPadLabel]="'panelMapNodeActionsTrainer.visitTrainer' | t"
    >
      {{ 'panelMapNodeActionsTrainer.visit' | t }}
    </button>
  `,
})
export class PanelMapNodeActionsTrainerComponent {
  public visit = output<void>();
}
