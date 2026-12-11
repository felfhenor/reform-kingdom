import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import type { Event } from '@angular/router';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { BannerAnalyticsConsentComponent } from '@components/banner-analytics-consent/banner-analytics-consent.component';
import { CardAchievementComponent } from '@components/card-achievement/card-achievement.component';
import { ScreenLoadingComponent } from '@components/screen-loading/screen-loading.component';
import { TutorialOverlayComponent } from '@components/tutorial-overlay/tutorial-overlay.component';
import {
  FF_GAMEPAD_PRIORITY,
  FFBarPromptsComponent,
  ffBindSwalGamepad,
  FFButtonCloseComponent,
  FFFocusService,
  ffGamepadBindFocusTips,
  ffGamepadOn,
  ffModalCloseTop,
  ffModalHasAnyOpen,
  FFNumberPopupComponent,
  FFSelectPopupComponent,
  FFTeleportOutletDirective,
} from '@felfhenor/ui';
import { isDemoBuild } from '@helpers/demo/demo';
import { keybindsInit } from '@helpers/keybinds/keybind-catalog.ui';
import { AnimationService } from '@services/animation.service';
import { LoadingService } from '@services/loading.service';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    ScreenLoadingComponent,
    FFTeleportOutletDirective,
    BannerAnalyticsConsentComponent,
    TutorialOverlayComponent,
    CardAchievementComponent,
    FFBarPromptsComponent,
    FFSelectPopupComponent,
    FFNumberPopupComponent,
    FFButtonCloseComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  host: { '(document:contextmenu)': 'onContextMenu()' },
})
export class AppComponent {
  private anim = inject(AnimationService);
  private router = inject(Router);
  protected loadingService = inject(LoadingService);

  protected readonly isHomeRoute = signal(true);

  protected readonly selectPopupPriority = FF_GAMEPAD_PRIORITY.popover;

  constructor() {
    // Electron's window title follows the page's.
    if (isDemoBuild()) inject(Title).setTitle('re:Form Kingdom Demo');

    inject(FFFocusService);
    keybindsInit();
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event: Event) => {
      if (!(event instanceof NavigationEnd)) return;
      this.isHomeRoute.set(event.urlAfterRedirects === '/');
    });
    this.bindGamepadDialogs();
    ffBindSwalGamepad();
    ffGamepadBindFocusTips();
  }

  private bindGamepadDialogs(): void {
    ffGamepadOn('back', ffModalCloseTop, {
      priority: FF_GAMEPAD_PRIORITY.modal,
      enabled: ffModalHasAnyOpen,
      label: 'Close',
    });
  }

  onContextMenu(): boolean {
    return false;
  }

  public onLoadingLeave(event: AnimationCallbackEvent): void {
    this.anim.dismissOverlay(event.target as HTMLElement).finished.then(
      () => event.animationComplete(),
      () => event.animationComplete(),
    );
  }
}
