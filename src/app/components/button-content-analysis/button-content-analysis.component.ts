import { FFButtonComponent } from '@ff/components/button/button.component';
import { TPipe } from '@pipes/t.pipe';
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-button-content-analysis',
  imports: [FFButtonComponent, TPipe],
  templateUrl: './button-content-analysis.component.html',
  styleUrl: './button-content-analysis.component.scss',
})
export class ButtonContentAnalysisComponent {
  private router = inject(Router);

  public open() {
    const url = this.router.serializeUrl(this.router.createUrlTree(['/debug']));
    window.open(url, '_blank');
  }
}
