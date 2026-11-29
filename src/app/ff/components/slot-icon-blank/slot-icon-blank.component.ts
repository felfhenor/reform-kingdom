import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'ff-slot-icon-blank',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  templateUrl: './slot-icon-blank.component.html',
  styleUrl: './slot-icon-blank.component.scss',
})
export class FFSlotIconBlankComponent {
  public showBackground = input(true);
}
