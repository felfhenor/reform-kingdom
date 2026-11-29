import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import type { Event } from '@angular/router';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { CardAchievementComponent } from '@components/card-achievement/card-achievement.component';
import { BannerAnalyticsConsentComponent } from '@components/banner-analytics-consent/banner-analytics-consent.component';
import { ScreenLoadingComponent } from '@components/screen-loading/screen-loading.component';
import { TutorialOverlayComponent } from '@components/tutorial-overlay/tutorial-overlay.component';
import { FFBarPromptsComponent } from '@ff/components/bar-prompts/bar-prompts.component';
import { FFSelectPopupComponent } from '@ff/controls/select-popup.component';
import { FFNumberPopupComponent } from '@ff/controls/number-popup.component';
import { FFButtonCloseComponent } from '@ff/components/button-close/button-close.component';
import { FFTeleportOutletDirective } from '@ff/portal/ff-teleport-outlet.directive';
import { FFFocusService } from '@ff/focus/ff-focus.service';
import { ffGamepadOn } from '@ff/input/ff-gamepad-on';
import { isDemoBuild } from '@helpers/demo/demo';
import { FF_GAMEPAD_PRIORITY } from '@ff/input/ff-gamepad-priority';
import { ffGamepadBindFocusTips } from '@ff/input/ff-gamepad-helpers';
import { ffBindSwalGamepad } from '@ff/controls/ff-swal-gamepad';
import { ffModalCloseTop, ffModalHasAnyOpen } from '@ff/modal/ff-modal-stack';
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
    this.router.events.subscribe((event: Event) => {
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

  @HostListener('document:contextmenu')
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
