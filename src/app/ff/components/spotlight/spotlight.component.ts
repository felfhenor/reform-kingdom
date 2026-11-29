import type { AnimationCallbackEvent } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { ffSpotlightCalloutPosition } from '@ff/components/spotlight/ff-spotlight-position';
import { FFFocusScopeDirective } from '@ff/focus/ff-focus-scope.directive';
import { FFMotionService } from '@ff/motion/ff-motion.service';

// Dims everything but `rect` and shows the projected content in a callout beside it.
@Component({
  selector: 'ff-spotlight',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FFFocusScopeDirective],
  templateUrl: './spotlight.component.html',
  styleUrl: './spotlight.component.scss',
})
export class FFSpotlightComponent {
  private anim = inject(FFMotionService);

  public rect = input<DOMRect>();
  public priority = input<number>(0);

  protected calloutPosition = computed(() =>
    ffSpotlightCalloutPosition(
      this.rect(),
      window.innerWidth,
      window.innerHeight,
    ),
  );

  protected onCalloutEnter(event: AnimationCallbackEvent): void {
    this.anim.slideIn(event.target);
  }
}
