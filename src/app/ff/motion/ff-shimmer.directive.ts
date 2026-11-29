import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { FFMotionService } from '@ff/motion/ff-motion.service';

@Directive({
  selector: '[ffShimmer]',
})
export class FFShimmerDirective {
  constructor() {
    const anim = inject(FFMotionService).shimmer(
      inject(ElementRef<HTMLElement>).nativeElement,
    );
    inject(DestroyRef).onDestroy(() => anim.cancel());
  }
}
