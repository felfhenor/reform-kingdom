import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { FFButtonComponent } from '@felfhenor/ui';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-panel-map-node-actions-caravan',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, FFButtonComponent],
  templateUrl: './panel-map-node-actions-caravan.component.html',
  styleUrl: './panel-map-node-actions-caravan.component.scss',
})
export class PanelMapNodeActionsCaravanComponent {
  public openTrade = output<void>();
}
