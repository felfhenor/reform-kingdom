import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from '@components/navbar/navbar.component';
import { FFFadeInDirective } from '@ff/motion/ff-fade-in.directive';
import { modsApplyForNewGame } from '@helpers/mod/mod-newgame.ui';

@Component({
  selector: 'app-setup',
  imports: [RouterOutlet, NavbarComponent],
  hostDirectives: [FFFadeInDirective],
  templateUrl: './setup.component.html',
  styleUrl: './setup.component.scss',
})
export class SetupComponent {
  constructor() {
    modsApplyForNewGame();
  }
}
