import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FFIconComponent } from '@felfhenor/ui';

@Component({
  selector: 'app-badge-infusable',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFIconComponent],
  templateUrl: './badge-infusable.component.html',
  styleUrl: './badge-infusable.component.scss',
})
export class BadgeInfusableComponent {}
