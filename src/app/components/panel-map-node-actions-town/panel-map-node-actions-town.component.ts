import { TPipe } from '@pipes/t.pipe';
import { FFButtonComponent } from '@felfhenor/ui';
import { ChangeDetectionStrategy, Component, output } from '@angular/core';

@Component({
  selector: 'app-panel-map-node-actions-town',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, FFButtonComponent],
  templateUrl: './panel-map-node-actions-town.component.html',
  styleUrl: './panel-map-node-actions-town.component.scss',
})
export class PanelMapNodeActionsTownComponent {
  public openTown = output<void>();
}
