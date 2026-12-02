import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { FFButtonCloseComponent, FFButtonComponent } from '@felfhenor/ui';
import { canAnalyticsActivate } from '@helpers/engine';
import { setOption } from '@helpers/state-options';
import { shouldShowAnalyticsConsentBanner } from '@helpers/state-options.ui';
import { TPipe } from '@pipes/t.pipe';

@Component({
  selector: 'app-banner-analytics-consent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFButtonComponent, TPipe, FFButtonCloseComponent],
  templateUrl: './banner-analytics-consent.component.html',
  styleUrl: './banner-analytics-consent.component.scss',
})
export class BannerAnalyticsConsentComponent {
  public showBanner = computed(
    () => shouldShowAnalyticsConsentBanner() && canAnalyticsActivate(),
  );

  optIn(): void {
    setOption('analyticsEnabled', true);
    setOption('analyticsOptInDismissed', true);
  }

  dismiss(): void {
    setOption('analyticsOptInDismissed', true);
  }
}
